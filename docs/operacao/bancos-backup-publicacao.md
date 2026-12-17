# Bancos, backup e publicação da NODU

Procedimento escrito para quem opera a NODU (o mantenedor). Cobre RNF-016 (bancos separados), RNF-017 (backup, exportação e restauração) e RNF-020 (janela de publicação). É só procedimento: nada aqui foi executado e nenhum valor real de ambiente está registrado. Onde aparece `<...>`, use o valor do cofre de segredos do ambiente.

## Pré-requisito: Redis 7 ou mais novo

O limite de tentativas do web usa `EXPIRE <chave> <segundos> NX`, que só existe a partir do Redis 7. Antes de publicar o web em um ambiente, confira a versão do Redis dele (`redis-cli INFO server`, campo `redis_version`). O `docker-compose` local usa `redis:7-alpine`; a versão de produção ainda precisa ser confirmada. Com Redis 6 ou anterior, o comando falha e o pedido passa sem limite (o erro vai para o log).

## 1. Bancos separados

Cada ambiente tem o seu banco Postgres, com credencial própria. Nenhum ambiente usa a `DATABASE_URL` de outro.

| Ambiente | Uso | Banco | Variável |
| --- | --- | --- | --- |
| e2e | `npm run test:e2e` e CI; apagado e recriado à vontade | `nodu_e2e` | `DATABASE_URL` do e2e |
| dev | desenvolvimento local; dados de mentira | banco local de dev | `DATABASE_URL` do `.env` local |
| produção | dados reais | banco próprio da VPS (no diretório do compose) | `<DATABASE_URL_PRODUCAO>` |

Regras:

- Preview e testes sempre apontam para e2e ou dev, nunca para produção.
- A `DATABASE_URL` de produção vive só no ambiente de produção (arquivo de ambiente do compose da VPS), nunca no repositório, no CI nem no `.env` local.
- Antes de qualquer comando que mexa em banco (`prisma migrate`, `psql`, script), confira em qual banco a variável aponta. Em dúvida, não rode.
- O banco do legado (Supabase) é outra coisa e não entra aqui; sua migração é do M11.

## 2. Backup antes de toda migração em produção

Nenhuma migração entra em produção sem backup feito e conferido antes. Ordem:

1. Confirme que a migração passou no CI, inclusive em `npm run check:migrations` (sem comando destrutivo, ou com a linha `-- nodu:destrutiva-aprovada <motivo>` revisada logo acima do comando destrutivo, que é o único isento).
2. Estando dentro da janela de publicação (seção 4), gere o backup completo:

   ```bash
   pg_dump --format=custom --no-owner \
     --file="nodu-prod-antes-<AAAAMMDD-HHMM>.dump" \
     "<DATABASE_URL_PRODUCAO>"
   ```

3. Confira que o arquivo existe, tem tamanho coerente e é legível:

   ```bash
   pg_restore --list "nodu-prod-antes-<AAAAMMDD-HHMM>.dump" | head
   ```

4. Anote as contagens das tabelas principais antes da migração (por exemplo, `SELECT count(*) FROM profiles;` e o mesmo para `audit_log` e `access_log`).
5. Guarde o arquivo fora da VPS, em armazenamento de acesso restrito (`<DESTINO_DO_BACKUP>`), criptografado.
6. Rode `npx prisma migrate deploy` apontando para produção.
7. Refaça as contagens: devem ser iguais ou maiores. Se algo estiver errado, pare e decida entre corrigir com nova migração aditiva ou restaurar o backup (seção 3).

## 3. Exportação semanal e teste de restauração

### Exportação semanal das tabelas críticas

Toda semana, exporte as tabelas críticas para armazenamento fora da VPS: `profiles`, `audit_log`, `access_log` e `config` (somar as que os marcos seguintes marcarem como críticas, como clientes, contratos e financeiro).

```bash
pg_dump --format=custom --no-owner \
  --table=profiles --table=audit_log --table=access_log --table=config \
  --file="nodu-criticas-<AAAAMMDD>.dump" \
  "<DATABASE_URL_PRODUCAO>"
```

Registre a data e o tamanho de cada exportação. Mantenha pelo menos as últimas 8 semanas. O backup automático do provedor da VPS ou do banco, quando existir, complementa a exportação e não a substitui.

### Teste de restauração trimestral

A cada três meses, restaure o backup completo mais recente (o `pg_dump` de formato custom feito antes da última migração, não a exportação semanal parcial das tabelas críticas) em um banco descartável, nunca em produção, e confira o resultado:

```bash
createdb nodu_restauracao_teste
pg_restore --no-owner --dbname="<DATABASE_URL_RESTAURACAO_TESTE>" \
  "nodu-prod-antes-<AAAAMMDD-HHMM>.dump"
```

1. Compare as contagens das tabelas com as anotadas no backup.
2. Suba a api apontando para o banco restaurado e confira `GET /api/v1/health` (200).
3. Apague o banco descartável (`dropdb nodu_restauracao_teste`).
4. Registre a data, o arquivo usado, o tempo da restauração e o que deu errado, se algo deu.

Restauração real em produção só com decisão do dono: pare a api, restaure sobre um banco novo, troque a `<DATABASE_URL_PRODUCAO>` e suba a api; nunca restaure por cima do banco em uso.

## 4. Janela de publicação

Publicações em produção acontecem entre 22h e 6h, horário de Brasília (America/Sao_Paulo). Fora dela só com autorização do dono, registrada no commit ou na issue. Isso vale para a api, o web e qualquer migração.

Roteiro de uma publicação:

1. Confirme o horário em Brasília e que o CI da milestone está verde.
2. Se houver migração, faça o backup (seção 2).
3. Publique; o CD do web reverte sozinho se `/api/health` não responder.
4. Confira `GET /api/v1/health` da api e `/api/health` do web.
5. Acompanhe os logs de erro por alguns minutos (linhas JSON com `correlationId`).
