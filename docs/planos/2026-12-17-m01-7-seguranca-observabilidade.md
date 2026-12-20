# M01.7: segurança e observabilidade, plano de implementação

> **Para agentes:** use superpowers:subagent-driven-development para executar tarefa por tarefa. Passos em checkbox (`- [ ]`).

**Objetivo:** a api e o web da NODU se defendem sozinhos (cabeçalhos, CSP, limite de tentativas, limite de corpo, erros sem detalhe interno), registram erros em JSON com o id de correlação e o CI barra migração destrutiva.

**Arquitetura:** na api, middlewares e guard próprios em `src/presentation/common` (padrão do auth, sem `helmet` nem `@nestjs/throttler`) e o logger JSON do Nest. No web, cabeçalhos, CSP com nonce e limite por IP no `proxy.ts`, com o Redis que o web já usa.

**Stack:** NestJS 12, Prisma 7, Vitest (api); Next.js 16, React 19, ioredis, Vitest (web); GitHub Actions.

**Desenho:** `docs/superpowers/specs/2026-12-17-m01-7-seguranca-observabilidade-design.md` (leia a seção "Escolhas fixadas").

## Global Constraints

- Repositórios `api-nodu` e `web-nodu`, branch `milestone/01-fundacao`; nada vai para `main` nem `develop`; push só na milestone.
- Commits só com a linha de título, sem corpo, sem `Co-Authored-By`, sem travessões.
- Sem dependência nova de segurança ou log (nada de `helmet`, `@nestjs/throttler`, `pino`).
- Cabeçalhos (RNF-003): `X-Content-Type-Options: nosniff`; `X-Frame-Options: SAMEORIGIN` no web e `DENY` na api; `Referrer-Policy: strict-origin-when-cross-origin`; `Permissions-Policy: camera=(), microphone=(self), geolocation=()`; sem `X-Powered-By`; `Strict-Transport-Security: max-age=31536000; includeSubDomains` só com `NODE_ENV=production`.
- Limite (RNF-005): api 120 pedidos por minuto por identidade (`profile.authSub` + empresa), rotas `@Public()` isentas; web 30 por minuto por IP em `/api/auth/login` e 120 por minuto por IP em Server Actions (pedidos com cabeçalho `next-action`); callback do OIDC fora do limite. Estouro: 429, `Retry-After` com os segundos até a janela abrir, código `TOO_MANY_REQUESTS`, mensagem "Muitas tentativas. Aguarde um pouco e tente de novo.".
- IP no web: último valor de `x-forwarded-for`; sem o cabeçalho, `unknown`. Redis fora do ar: o pedido passa e o erro vai para o log.
- Corpo (RNF-009): Server Actions até `25mb`; api JSON até `1mb`, com o corpo cru preservado para o webhook; estouro na api: 413, código `PAYLOAD_TOO_LARGE`, mensagem "O conteúdo enviado passa do limite permitido.".
- Erros (RNF-007): nenhuma resposta da api ou do web traz pilha, SQL, nome de tabela ou mensagem de exceção interna.
- Logs (RNF-013): uma linha JSON por evento, com nível, mensagem, `correlationId`, método, rota e status; nunca cabeçalho `authorization`, cookie, token, senha, segredo, link de convite ou corpo de pedido.
- Health: um por serviço, sem rota nova; o do web continua como está.
- Migrações (RNF-015): migração com nome posterior a `20261221120000_padrao_das_regras_de_prazo` não pode ter `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, `DELETE FROM`, `ALTER COLUMN ... TYPE` nem `RENAME`, salvo linha `-- nodu:destrutiva-aprovada <motivo>` no próprio SQL; as anteriores ficam numa lista de aceitas no script.
- Testes com `TZ=UTC` nos dois CIs (a api já fixa no vitest).
- Verificação api: `npm run lint && npm run typecheck && npm run knip && npm test && npm run test:e2e`; web: `npm run lint && npm run typecheck && npm run knip && npm run format:check && npm test`. PATH: `export PATH=~/.nvm/versions/node/v25.9.0/bin:$PATH`.

## Review Focus

1. Login com a CSP ligada (dev e build de produção): o redirecionamento ao login central, a volta do callback e a troca de empresa funcionam; nenhum script ou estilo do Next é bloqueado (nonce chega ao Next pelo cabeçalho do pedido).
2. Janela do limite: a contagem zera ao fim do minuto e duas identidades (ou dois IPs) não se afetam; pedidos simultâneos não passam do limite por corrida.
3. Redis fora do ar no web: login e Server Actions continuam funcionando, com erro no log.
4. `x-forwarded-for` com vários valores forjados: vale o último; o primeiro (forjável) não muda a chave.
5. Logs de erro com pedido que tinha `authorization`, cookie e corpo: nada disso aparece na linha.

Cada item tem teste na tarefa dona (indicado nela).

---

### Task 1: cabeçalhos e limite de corpo na api

**Files:** Create `src/presentation/common/security-headers.ts` (+ `.spec.ts`); Modify `src/app.setup.ts`, `src/domain/errors/error-codes.ts`, `src/presentation/errors/exception-classifier.ts`, `status-for-code.ts`; Test `test/e2e/security.e2e-spec.ts`.

**Interfaces:** Produces `securityHeaders(options: { production: boolean }): RequestHandler`; `ErrorCode.PAYLOAD_TOO_LARGE` (413) e `ErrorCode.TOO_MANY_REQUESTS` (429) em `status-for-code`.

- [ ] Teste e2e que falha: `GET /api/v1/health` traz os cabeçalhos das Global Constraints (api: `X-Frame-Options: DENY`), não traz `X-Powered-By`, e não traz HSTS fora de produção; unidade: com `production: true` traz o HSTS exato.
- [ ] Teste e2e que falha: `POST` com JSON acima de `1mb` numa rota autenticada responde 413 com `code: 'PAYLOAD_TOO_LARGE'` e a mensagem exata, sem detalhe do body-parser; o webhook de acesso continua conferindo a assinatura sobre o corpo cru (o e2e `access-events` segue verde).
- [ ] Rodar `npm run test:e2e -- security` → FAIL.
- [ ] Implementar: `securityHeaders` em `configureApp`, `app.disable('x-powered-by')`, `app.useBodyParser('json', { limit: '1mb' })` (corpo cru preservado), classificação do erro `entity.too.large` do body-parser como `PAYLOAD_TOO_LARGE`.
- [ ] Verificação completa da api → PASS.
- [ ] Commit `feat(seguranca): cabeçalhos de segurança e limite de corpo na api`.

### Task 2: limite de tentativas na api

**Files:** Create `src/presentation/common/rate-limit.guard.ts`, `src/presentation/common/fixed-window-counter.ts` (+ `.spec.ts` de cada); Modify `src/presentation/auth/auth.module.ts` (guard global registrado depois de `AuthenticationGuard`); Test `test/e2e/security.e2e-spec.ts`.

**Interfaces:**
- Consumes: `ErrorCode.TOO_MANY_REQUESTS` (Task 1); `AuthenticatedRequest` (`profile`, `workspace`); `IClock`/`CLOCK`; `isPublicRoute`.
- Produces: `class FixedWindowCounter { constructor(limit: number, windowMs: number); hit(key: string, now: Date): { allowed: boolean; retryAfterSeconds: number } }` (memória, apaga janelas vencidas ao contar); `RateLimitGuard`.

- [ ] Testes de unidade que falham: a 121ª chamada da mesma chave no mesmo minuto é recusada com `retryAfterSeconds` igual aos segundos até a janela abrir; outra chave não é afetada; na virada da janela volta a aceitar (Review Focus 2).
- [ ] Teste e2e que falha: com o limite reduzido por injeção para 3, a 4ª chamada da mesma identidade recebe 429 com `Retry-After`, `code: 'TOO_MANY_REQUESTS'` e a mensagem exata; outra identidade da mesma empresa recebe 200; `GET /api/v1/health` nunca recebe 429.
- [ ] Rodar → FAIL. Implementar com o limite e a janela num provider (`RATE_LIMIT` = `{ limit: 120, windowMs: 60_000 }`), a chave `${workspace.id}:${profile.authSub}`, e a resposta 429 pelo filtro global (lançar uma exceção classificada como `TOO_MANY_REQUESTS` carregando os segundos, e o filtro grava `Retry-After`).
- [ ] Verificação completa → PASS. Commit `feat(seguranca): limite de tentativas por identidade na api`.

### Task 3: erros sem detalhe e logs JSON na api

**Files:** Create `src/presentation/common/request-log.ts` (+ `.spec.ts`); Modify `src/main.ts` (logger JSON), `src/presentation/filters/global-exception.filter.ts`; Test `test/e2e/security.e2e-spec.ts`, `global-exception.filter.spec.ts`.

**Interfaces:** Produces `errorLogEntry(input: { correlationId: string; method: string; route: string; status: number; code: string; error?: unknown }): Record<string, unknown>` (só esses campos, mais `name` e `stack` do erro no 5xx).

- [ ] Testes que falham (e2e com rota de teste ou exceção forçada): exceção não tratada, erro do Prisma (`PrismaClientKnownRequestError`) e erro de validação respondem sem pilha, sem SQL, sem nome de tabela e sem a mensagem interna; o 5xx responde a mensagem genérica que o filtro já usa.
- [ ] Teste de unidade que falha: `errorLogEntry` para um pedido com `authorization`, cookie e corpo não contém nenhum deles (Review Focus 5); contém `correlationId`, método, rota (sem query string) e status.
- [ ] Rodar → FAIL. Implementar: `NestFactory.create(..., { logger: new ConsoleLogger({ json: true }) })` em produção e no e2e de log; o filtro registra `errorLogEntry` em vez da linha de texto; rota registrada sem a query string.
- [ ] Verificação completa → PASS. Commit `feat(observabilidade): erros sem detalhe e logs JSON na api`.

### Task 4: índices de consulta

**Files:** Create `prisma/migrations/20261222120000_indices_de_consulta/migration.sql`; Modify `prisma/schema.prisma`; Test `test/e2e/indexes.e2e-spec.ts`.

- [ ] Levantar as consultas de cada repositório Prisma (`src/infrastructure/**/prisma*.ts`) e listar as chaves estrangeiras e colunas de filtro ou ordenação sem índice (ex.: `access_log (workspace_id, profile_id)`, `audit_log (workspace_id, actor_id)`, `audit_log (workspace_id, entity, entity_id)` se filtrado); registrar a lista no relatório.
- [ ] Teste e2e que falha: consulta a `pg_indexes` confirma cada índice da lista, todos começando por `workspace_id` nas tabelas por empresa.
- [ ] Rodar → FAIL. Criar os índices no schema e na migração (só `CREATE INDEX`, nomes no padrão do Prisma); aplicar no banco de dev com `npx prisma migrate deploy`.
- [ ] Verificação completa → PASS. Commit `perf(banco): índices nas chaves e filtros das consultas`.

### Task 5: checagem de migração e CI da api

**Files:** Create `scripts/check-migrations.mjs`, `scripts/check-migrations.test.mjs` (ou `.spec.ts` no padrão do repositório); Modify `package.json` (`"check:migrations"`), `.github/workflows/ci.yaml`.

**Interfaces:** Produces `findDestructive(sql: string): string[]` (comandos encontrados, ignorando comentários e respeitando `-- nodu:destrutiva-aprovada <motivo>`) e o comando `npm run check:migrations` (sai com 1 e lista arquivo e comando quando acha).

- [ ] Testes que falham: recusa cada comando das Global Constraints (maiúsculas e minúsculas, com quebra de linha); aceita `CREATE INDEX`, `ADD COLUMN` anulável e `ALTER COLUMN ... SET DEFAULT`; aceita o comando com a linha de exceção; ignora o comando dentro de comentário; as migrações até `20261221120000_padrao_das_regras_de_prazo` ficam na lista de aceitas e não são lidas.
- [ ] Rodar → FAIL. Implementar; `npm run check:migrations` passa no repositório atual (a migração da Task 4 só cria índices).
- [ ] CI: passo `Check migrations` antes do build, e `TZ: UTC` no ambiente do job.
- [ ] Verificação completa → PASS. Commit `ci(banco): checagem de migração destrutiva`. Push da `milestone/01-fundacao` da api.

### Task 6: cabeçalhos e CSP no web

**Files:** Create `src/lib/security/csp.ts`, `src/lib/security/security-headers.ts` (+ `.test.ts`); Modify `src/proxy.ts` (+ `proxy.test.ts`).

**Interfaces:** Produces `buildCsp(input: { nonce: string; isDev: boolean; authOrigin: string }): string`; `securityHeaders(input: { nonce: string; isDev: boolean; production: boolean; authOrigin: string }): Record<string, string>`. O `proxy` gera o nonce (`crypto.randomUUID()` em base64), põe `x-nonce` e `Content-Security-Policy` no pedido repassado (para o Next aplicar o nonce) e os cabeçalhos na resposta, inclusive nos redirecionamentos.

- [ ] Testes que falham: CSP com `default-src 'self'`, `script-src 'self' 'nonce-<n>' 'strict-dynamic'`, `style-src` com nonce (em dev `'unsafe-inline'`), `img-src 'self' data:`, `font-src 'self'`, `connect-src 'self'` (em dev mais `ws:`), `frame-ancestors 'self'`, `form-action 'self' <origem do AUTH_ISSUER>`, `base-uri 'self'`, `object-src 'none'`; `unsafe-eval` só em dev; nonce diferente por pedido; cabeçalhos das Global Constraints presentes na resposta, no redirecionamento ao login e nas rotas públicas; HSTS só em produção.
- [ ] Rodar `npm test -- security proxy` → FAIL. Implementar seguindo `web-kontal/src/lib/security/csp.ts` e `web-kontal/src/proxy.ts` (só leitura), com a origem de `AUTH_ISSUER` (`new URL(env.AUTH_ISSUER).origin`).
- [ ] Verificação completa do web → PASS. Commit `feat(seguranca): cabeçalhos e CSP no web`.

### Task 7: limite por IP no web

**Files:** Create `src/lib/redis.ts`, `src/lib/security/rate-limit.ts`, `src/lib/security/client-ip.ts` (+ `.test.ts`); Modify `src/lib/auth/web-auth.ts` (usa o cliente de `src/lib/redis.ts`), `src/proxy.ts`.

**Interfaces:**
- Consumes: Task 6 (cabeçalhos também na resposta 429).
- Produces: `redis(): Redis` (um cliente por processo); `clientIp(headers: Headers): string`; `hitRateLimit(key: string, limit: number, windowSeconds: number): Promise<{ allowed: boolean; retryAfterSeconds: number }>` (`INCR` com `EXPIRE` na primeira contagem, numa transação `MULTI`; erro do Redis → `{ allowed: true, retryAfterSeconds: 0 }` e log).

- [ ] Testes que falham: `clientIp` com `x-forwarded-for: 1.1.1.1, 2.2.2.2` devolve `2.2.2.2`, sem o cabeçalho devolve `unknown` (Review Focus 4); a 31ª chamada a `/api/auth/login` do mesmo IP no minuto recebe 429 com `Retry-After` e a mensagem exata; `/api/auth/callback` nunca é limitado; pedido com `next-action` é limitado a 120; outro IP não é afetado; com o Redis falhando o pedido passa e o erro é registrado (Review Focus 3).
- [ ] Rodar → FAIL. Implementar no `proxy` antes da checagem de sessão; prefixo de chave `web-nodu:rl:`.
- [ ] Verificação completa → PASS. Commit `feat(seguranca): limite de tentativas por IP no web`.

### Task 8: corpo de 25 MB, logs e erros no web, CI

**Files:** Create `src/lib/log.ts` (+ `.test.ts`); Modify `next.config.ts`, os pontos com `console.error` (`src/app/error.tsx`, `src/app/api/auth/*/route.ts`, `src/app/(app)/config/usuarios/page.tsx`, `src/lib/auth/web-auth.ts`, `src/lib/security/rate-limit.ts`), `.github/workflows/ci.yaml`.

**Interfaces:** Produces `logError(message: string, context?: { correlationId?: string; route?: string; error?: unknown }): void` (uma linha JSON com `level: 'error'`, `message`, `route`, `correlationId`, `errorName`; nunca a mensagem nem a pilha do erro quando vier de fora, nunca cookie, token ou corpo).

- [ ] Testes que falham: `logError` escreve uma linha JSON com esses campos e sem `stack`, cookie ou token; `next.config` tem `experimental.serverActions.bodySizeLimit: '25mb'` (ou a chave atual do Next 16); as telas de erro mostram só texto genérico (o teste existente de `error.tsx` continua).
- [ ] Rodar → FAIL. Implementar e trocar todos os `console.error` de produção por `logError` (sem sobrar nenhum: `grep -rn "console.error" src --include=*.ts* | grep -v test` vazio).
- [ ] CI: `TZ: UTC` no ambiente do job de teste.
- [ ] Verificação completa → PASS (`npm test` duas vezes). Commit `feat(observabilidade): logs JSON, corpo de 25 MB e CI com fuso fixo no web`. Push da `milestone/01-fundacao` do web.

### Task 9: procedimento, requisitos e issues

**Files:** Create `docs/operacao/bancos-backup-publicacao.md`; Modify `docs/requisitos.md` (RNF-003, 004, 005, 007, 009, 013, 015, 016, 017, 019, 020 e RF-062 com o que o M01.7 entregou ou para onde foi).

- [ ] Procedimento: bancos separados (teste e2e, dev, produção), backup antes de toda migração em produção, exportação semanal das tabelas críticas, teste de restauração trimestral, janela de publicação das 22h às 6h de Brasília, com os comandos de referência (`pg_dump`, `pg_restore`) e sem nenhum valor de ambiente real.
- [ ] Requisitos atualizados; nas issues dos marcos donos (CRM, PDFs, leads), um comentário curto com o item que veio do M01.7 (métricas de falha, uploads, paginação de 120 e desempenho com 5.000 leads).
- [ ] Commit `docs(operacao): procedimento de bancos, backup e publicação, e requisitos do M01.7`. Push da api.

### Task 10: conferência no navegador

- [ ] Com o ambiente local (web 3000, api 3333, auth 3340/3350, emuladores; dados em `.emulator-data`), entrar como `conferencia@nodu.test` (senha `segredo-local-789`): login, troca de empresa, abrir as telas de `/config`, salvar uma configuração. Console do navegador sem violação de CSP. Cabeçalhos conferidos na resposta da página e da api.
- [ ] Build de produção do web (`npm run build && npm start` numa porta livre) com a mesma conferência de CSP (Review Focus 1), parando depois o processo iniciado.
- [ ] Capturas `m017-*.png` no scratchpad. Falha de código vira teste antes da correção.
