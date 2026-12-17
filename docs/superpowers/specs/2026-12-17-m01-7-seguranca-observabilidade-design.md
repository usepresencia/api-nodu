# M01.7: segurança e observabilidade (desenho)

Repositórios: `api-nodu` e `web-nodu`, branch `milestone/01-fundacao`. Issues: api#8 e web#6 (segurança: RNF-003, RNF-004, RNF-005, RNF-007, RNF-009), api#9 e web#7 (observabilidade e qualidade: RF-062, RNF-013, RNF-015, RNF-019, com partes de RNF-010, RNF-016, RNF-017 e RNF-020). Vem depois do M01.6.

## Intenção

Fechar a base técnica da NODU antes dos módulos de negócio: a aplicação se defende sozinha (cabeçalhos, CSP, limite de tentativas, limite de corpo, erros sem detalhe interno), diz quando está doente (health que confere as dependências, logs de erro estruturados com o id de correlação) e o CI impede que uma mudança perigosa entre (migração destrutiva, falha de autorização).

## Decisões do dono

1. Escopo (17/12): o M01.7 entrega só o que tem onde morar hoje. O resto vai para a issue do marco dono:
   - métricas de falha do CRM e dos PDFs: marcos do CRM e dos PDFs;
   - uploads de prints: os módulos que os usam (o limite de 25 MB entra já);
   - desempenho com 5.000 leads e paginação de 120: marco das listas de leads;
   - backup, bancos de produção separados e janela de publicação: só procedimento escrito, nada executado na VPS nem em produção.
2. Portal do cliente (17/12): sai do link `/c/<código>` e passa a usar o login central (registrado em api#53). O limite de tentativas do portal deixa o M01.7; o do login é do auth (`auth_rate_limits`).

## Objetivos

- **Cabeçalhos (RNF-003)** em toda resposta da api e do web: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN` (a api, que só devolve JSON, usa `DENY`), `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(self), geolocation=()`, sem `X-Powered-By`, e `Strict-Transport-Security` em produção.
- **CSP (RNF-004)** no web: nonce por requisição, `strict-dynamic`, `frame-ancestors 'self'`, `form-action` liberando o próprio app e o login central (o redirecionamento do OIDC), `connect-src` com o próprio app; em dev libera `unsafe-eval` e `ws:` como no Kontal.
- **Limite de tentativas (RNF-005)**: na api, por identidade (o `sub` do token) e não por IP, porque quem chama a api é o servidor do web; no web, por IP nas rotas `/api/auth/*` e nas Server Actions. Estourar o limite responde 429 com mensagem em português e `Retry-After`.
- **Erros (RNF-007)**: a api já tem o filtro global; conferir com testes que nenhum caminho (exceção não tratada, erro do Prisma, erro de validação) devolve pilha, SQL ou mensagem interna. No web, as telas de erro e as Server Actions mostram texto genérico e registram o detalhe só no log do servidor.
- **Corpo (RNF-009)**: Server Actions aceitam até 25 MB; a api aceita corpo JSON pequeno por padrão, com o limite configurado em um lugar.
- **Health (RF-062, RNF-013)**: a api continua em `/api/v1/health` conferindo o banco; o web mantém `/api/health` (servidor de pé, usado pelo CD) e ganha `/api/health/ready`, que confere se a api responde (com tempo limite curto) e responde 503 quando ela não responde, sem expor detalhe.
- **Logs (RNF-013)**: logs de erro em JSON, uma linha por evento, com nível, mensagem, `correlationId`, rota e status; nunca com segredo, token, senha ou corpo de pedido.
- **Índices (RNF-010, parte)**: índice em toda chave estrangeira e em toda coluna usada em filtro ou ordenação pelas consultas que já existem, sempre começando por `workspace_id` quando a tabela é por empresa.
- **Migrações (RNF-015)**: o CI recusa migração nova com comando destrutivo (`DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, `DELETE FROM`, `ALTER COLUMN ... TYPE`, `RENAME`), salvo uma linha de exceção explícita revisada; migrações já aplicadas ficam fora da checagem.
- **CI (RNF-019)**: os dois pipelines já rodam lint, knip, audit, typecheck, testes e build (e e2e na api). Entram: a checagem de migração, o fuso fixo e a garantia de que os testes de autorização rodam (já fazem parte dos e2e).
- **Procedimento escrito (RNF-016, RNF-017, RNF-020)**: documento com bancos separados (teste e produção), backup antes de toda migração, exportação semanal, teste de restauração e a janela de publicação das 22h às 6h. Nada é executado.

## Fora deste bloco

Métricas do CRM e dos PDFs, uploads, paginação e desempenho de leads, WCAG e mobile (RNF-018, entram com as telas), portal, execução de backup ou qualquer ação em produção.

## Não pode acontecer

- A CSP quebrar o login: o redirecionamento para o login central e a volta do callback precisam funcionar em dev e em produção.
- O limite de tentativas da api barrar um usuário legítimo por causa do IP compartilhado do servidor do web.
- Log com token, cookie, senha, segredo de client, link de convite ou corpo de pedido.
- O health do web derrubar o container por lentidão da api (tempo limite curto e resposta 503, não travar).

## Abordagens consideradas

- **Cabeçalhos e limite na api.** (a) Bibliotecas (`helmet`, `@nestjs/throttler`); (b) middlewares próprios, como o auth já faz (`security-headers.middleware`, `rate-limiter.service`). Escolha: (b), por seguir o padrão do auth, ter poucos cabeçalhos e evitar dependência para algo de poucas linhas.
- **Onde guardar a contagem do limite.** Na api: (a) memória do processo; (b) Postgres, como o auth; (c) Redis. Escolha: memória na api (um container só, a contagem por identidade é barata e reiniciar zera sem risco) e Redis no web, que já usa Redis para a sessão. Postgres ficou de fora para não gravar a cada pedido.
- **Logs estruturados.** (a) `nestjs-pino`/`pino`; (b) o logger do próprio Nest em modo JSON. Escolha: (b) na api, sem dependência nova; no web, um utilitário pequeno de log JSON em `src/lib` usado pelos pontos que hoje chamam `console.error`.
- **CSP.** Montada no `proxy.ts` com nonce, como em `web-kontal/src/lib/security/csp.ts` (só referência). Alternativa descartada: cabeçalhos fixos no `next.config`, que não permitem nonce.
- **Checagem de migração.** Script no repositório (sem dependência) que lê só as migrações novas da branch e procura os comandos destrutivos; roda no CI e localmente.

## Organização do código

- api: `src/presentation/common/security-headers.ts`, `src/presentation/common/rate-limit.*` (guard global depois da autenticação, chave pelo `sub`), configuração em `app.setup.ts`; logger JSON no `main.ts`; `scripts/check-migrations.mjs`; migração nova só com índices.
- web: `src/lib/security/csp.ts` e `security-headers.ts` usados pelo `proxy.ts`; limite por IP no `proxy.ts` para `/api/auth/*` e um helper para as Server Actions, com Redis; `src/lib/log.ts`; `next.config.ts` com `serverActions.bodySizeLimit: '25mb'`; health em `src/app/api/health/route.ts`.
- docs: `docs/operacao/bancos-backup-publicacao.md` (procedimento) e atualização de `docs/requisitos.md` e das issues dos marcos donos com o que foi movido.

## Testes que provam o bloco

- Cada cabeçalho presente em uma resposta da api (e2e) e do web (teste do `proxy`).
- CSP: nonce diferente por requisição; login central em `form-action`; sem `unsafe-eval` fora de dev.
- Limite: a N+1ª chamada da mesma identidade recebe 429 com `Retry-After`; outra identidade não é afetada; no web, por IP.
- Erros: exceção não tratada, erro do Prisma e erro de validação não devolvem pilha nem mensagem interna (e2e).
- Corpo acima do limite recusado com 413.
- Health do web: `/api/health` responde 200 mesmo com a api fora; `/api/health/ready` responde 200 com a api de pé e 503 com a api fora ou lenta.
- Log: um erro gera uma linha JSON com `correlationId` e sem o corpo do pedido.
- Checagem de migração: recusa cada comando destrutivo, aceita índices e colunas novas anuláveis, respeita a exceção explícita.

## Regras de entrega

TDD; verificação completa nos dois repositórios; commits só com o título; nada vai para `main` nem `develop`; push só na `milestone/01-fundacao`.

## Escolhas fixadas depois da revisão do desenho (minhas, corrigíveis)

1. **Dois health no web.** O CD do web chama `/api/health` depois da publicação e reverte se falhar; por isso essa rota continua só dizendo se o servidor Next está de pé (sem depender da api). A conferência da api fica numa rota nova, `/api/health/ready` (pública no `proxy.ts`), para monitoramento: 200 com a api respondendo, 503 sem expor detalhe quando ela não responde dentro do tempo limite. A ordem de publicação api e web não passa a importar.
2. **Origem do login central na CSP.** Uma origem só, derivada de `AUTH_ISSUER`: a tela de produtos é `${AUTH_ISSUER}/produtos` (`src/lib/auth/paths.ts`), mesma origem. Entra em `form-action` (e em `connect-src` se algum pedido do navegador for ao auth).
3. **Limite da api sem `sub`.** Rotas públicas (`@Public()`: health e webhook de acesso, que já confere assinatura) ficam isentas. Pedido sem token válido é recusado com 401 pela autenticação antes do limite, então não há contagem sem `sub`. Produção tem um container `nodu-api` só (compose em `/srv/nodu`); a contagem em memória vale enquanto for assim, e o desenho registra que mais réplicas exigem levar a contagem para o Redis.
4. **Base da checagem de migração.** As migrações até `20261221120000_padrao_das_regras_de_prazo` são anteriores a qualquer produção e algumas têm comandos destrutivos legítimos (quatro delas); ficam numa lista de aceitas fixada no próprio script. A checagem vale para toda migração com nome posterior a essa, em qualquer evento do CI (push na milestone ou PR), sem depender de comparação com outra branch.
5. **IP no web.** Produção: DNS direto para a VPS (Registro.br), sem CDN, com o Traefik na frente; o Traefik não confia em `X-Forwarded-For` vindo de fora e grava o IP do cliente. O limite usa o último valor de `X-Forwarded-For` (o que o proxy de confiança gravou). Redis fora do ar: o pedido passa (fail-open) e registra erro no log, para o Redis não derrubar o login.
6. **Rotas limitadas no web.** Só `/api/auth/login` (início do login) e as Server Actions. O callback do OIDC fica fora do limite: ele já é protegido pelo `state` e pelo PKCE, e limitá-lo poderia barrar logins legítimos atrás de um NAT.
7. **Menores.** `TZ=UTC` no CI do web como na api; a exceção da checagem é uma linha de comentário `-- nodu:destrutiva-aprovada <motivo>` no próprio SQL; `Retry-After` com os segundos até a janela abrir.

## O que fica com quem implementa

Valores exatos do limite (sugestão: 120 pedidos por minuto por identidade na api; 30 por minuto por IP nas rotas de login do web), a lista exata de índices (a partir das consultas existentes), o texto da mensagem do 429 e o formato do procedimento escrito.
