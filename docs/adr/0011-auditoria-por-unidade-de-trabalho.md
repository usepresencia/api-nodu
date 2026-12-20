# 0011. Auditoria por unidade de trabalho

## Contexto

O legado auditava por gatilho no banco (`audit_trigger`), e o registro mestre (RF-022) pedia na reescrita um interceptor de domínio ou uma extensão Prisma, não um gatilho. A ADR 0005 move as regras do banco para o domínio. O registro de auditoria e o de acessos também precisam ser imutáveis (RN-034).

## Decisão

- Toda escrita de agregado auditado passa por `IUnitOfWork.run(...)`, uma transação interativa do Prisma. A mudança e a entrada de auditoria são gravadas juntas: se uma falha, nenhuma fica.
- A entidade é registrada pelo nome da tabela (`profiles`), como no legado, para a tradução e a carga da M11. Hoje é a única entidade da NODU; as próximas entram pelo mesmo caminho.
- O autor é quem fez a mudança. No provisionamento do primeiro login, é a própria pessoa. A origem é `user`.
- `audit_log` e `access_log` só recebem `INSERT`. O repositório não expõe alteração, e a função de gatilho `refuse_change` recusa `UPDATE` e `DELETE` nas duas tabelas. O gatilho só bloqueia; não captura auditoria. `TRUNCATE` não é bloqueado e só é usado na limpeza dos testes e2e.
- Exclusão lógica (RN-038): arquivar preenche `archivedAt`, restaurar o limpa. Nenhum repositório chama `delete` nem `deleteMany`, e um teste de arquitetura verifica isso.
- `@RequireRoles(...roles)` exige papel nas rotas e responde 403 `FORBIDDEN`.
- Registro de acesso: `POST /api/v1/accesses`, para qualquer perfil logado, responde 204, conta uma vez as aberturas repetidas em 30 minutos e nunca derruba a resposta (RN-036). Cidade, região e país ficam nulos, porque o Traefik da VPS não envia cabeçalhos de localização.
- Leitura: `GET /api/v1/audit/changes` (Proprietário) e `GET /api/v1/audit/accesses` (Proprietário e Estratégia), com os 80 registros mais recentes.
- A tradução das linhas em frases (RF-025, RN-035) é do web; a API devolve as linhas cruas.

## Consequências

- Escrita fora de `IUnitOfWork.run` não é auditada. A regra depende do código e da revisão, não do banco.
- Quem tem acesso direto ao banco ainda pode fazer `TRUNCATE` e alterar o esquema.
- A auditoria cresce com cada agregado novo apenas pelo uso do mesmo caminho, sem gatilho para manter.

## Status

Aceita (14/12/2026).
