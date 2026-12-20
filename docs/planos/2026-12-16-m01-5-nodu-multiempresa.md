# M01.5: NODU multiempresa (plano de implementação)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a NODU atende todas as empresas que têm o produto no login central, com o token emitido para a empresa escolhida e os dados separados por empresa; trocar de empresa reautentica.

**Architecture:** o `auth-sdk` pede o login com `tenant`; o login central confere o vínculo, prende a empresa à concessão e põe `tenant` e `tenantName` no access token. A api-nodu lê a empresa só do token e filtra tudo por `workspace_id`. O web-nodu prende a sessão à empresa, troca de empresa com um novo login e mostra o seletor de empresa e o botão de setor na barra.

**Tech Stack:** `auth-sdk` (TypeScript, openid-client, Vitest); `api-auth-presencia` (NestJS, oidc-provider, Firestore, Vitest); `api-nodu` (NestJS, Prisma 7, zod 4, Vitest + e2e com `nodu_e2e`); `web-nodu` (Next.js 16, React 19, Vitest + Testing Library).

**Spec:** `api-nodu/docs/superpowers/specs/2026-12-16-m01-5-nodu-multiempresa-design.md`.

## Global Constraints

- Id de empresa (workspace) é UUID v4 em todo lugar: parâmetro `tenant`, claims `tenant` e `companyId`, coluna `workspace_id` (`@db.Uuid`), schemas zod (`z.uuid({ version: 'v4' })`).
- Claims novas no access token do client com `tenantLogin`: `tenant` (id) e `tenantName`. A claim `noduMemberships` passa a ser `{ companyId, role, name }[]` com todas as empresas NODU da pessoa.
- Erros do `/authorize` para client com `tenantLogin`: `invalid_request` (tenant não é UUID v4), `access_denied` (sem vínculo ativo, ou nenhuma empresa), `tenant_required` (sem `tenant` e mais de uma empresa).
- Nenhum caso de uso da api-nodu recebe a empresa do corpo, da URL ou de cabeçalho; só do token, via guard.
- Cookies do web-nodu: `nodu-tenant` e `nodu-panel` com `path=/`, `max-age=31536000`, `samesite=lax`.
- Branches: `auth-sdk` em `feat/tenant-login` (a partir da `develop`); `api-auth-presencia` em `feat/issue-100-acesso-central-convites` (PR #101); `api-nodu` e `web-nodu` em `milestone/01-fundacao`. Nada vai para `main` nem `develop`.
- **Paradas obrigatórias para o dono:** publicar o `@usepresencia/auth` 0.3.0; gravar o catálogo de produção (`tenantLogin` da NODU no Firestore de produção). Localmente, só emuladores.
- Commits: em todos os repositórios, só a linha de título (`feat(multiempresa): ...`), sem corpo e sem trailer de coautoria. Sem travessões.
- Verificação: auth e `auth-sdk` `npm run lint && npm run typecheck && npm test`; api-nodu `npm run lint && npm run typecheck && npm run knip && npm test && npm run test:e2e`; web-nodu `npm run lint && npm run typecheck && npm run knip && npm run format:check && npm test`. PATH com `~/.nvm/versions/node/v25.9.0/bin`.

## Review Focus

1. Aba antiga depois da troca de empresa: uma escrita com o id de um registro da empresa anterior responde 404 e nunca altera a empresa nova (Task 6).
2. Mesmo e-mail em duas empresas: dois perfis independentes; evento de webhook da empresa B não toca o perfil da empresa A (Tasks 5 e 6).
3. Token sem `tenant` (emitido antes da mudança, ou de client sem `tenantLogin`): 401 na api-nodu, e o web leva a um novo login em vez de laço (Tasks 4 e 7).
4. `?empresa=` inválido (não UUID v4) na raiz do web: ignorado, sem login com `tenant` lixo (Task 7).
5. Vínculo removido na empresa atual mantendo outra: a api recusa na empresa removida e a pessoa continua entrando na outra (Tasks 3 e 4).

---

### Task 1: `auth-sdk` pede o login com a empresa

**Files:**
- Modify: `src/web/login.ts`, `src/web/errors.ts`, `src/web/oidc.ts`, `src/web/web-auth.ts`, `README.md`, `package.json` (versão 0.3.0), `CHANGELOG.md`
- Test: `src/web/login.test.ts`

**Interfaces:**
- Produces: `StartLoginInput { returnTo?: string; tenant?: string }`; `FinishedLogin { sessionId; cookies; returnTo?; tenant?: string }` (`tenant` = claim `tenant` do access token recebido no token endpoint); `WebAuthErrorCode` ganha `'TENANT_REQUIRED'` (mensagem "Escolha a empresa."); `WebAuthError.tenant?: string` preenchido em `ACCESS_DENIED` e `TENANT_REQUIRED` quando o login pediu empresa.

- [ ] **Step 1: Testes que falham:**
  - `startLogin com tenant manda tenant no authorize e guarda na transação`.
  - `startLogin com tenant que não é UUID v4 lança TypeError sem gravar transação`.
  - `finishLogin devolve o tenant da claim do access token`; `sem a claim, tenant fica ausente`.
  - `erro tenant_required no retorno vira TENANT_REQUIRED com o tenant pedido`; `access_denied com tenant pedido leva o tenant no erro`.
- [ ] **Step 2:** `npm test -- login` → FAIL.
- [ ] **Step 3:** Implementar. O `tenant` vai como parâmetro extra do `buildAuthorizationUrl` e dentro da transação selada.
- [ ] **Step 4:** `npm run lint && npm run typecheck && npm test` → PASS.
- [ ] **Step 5:** Commit `feat(web): login com a empresa escolhida`, versão 0.3.0 no `package.json` e no `CHANGELOG.md`, push da `feat/tenant-login`.
- [ ] **Step 6: PARAR.** Pedir ao dono que publique o 0.3.0 (ou autorize a publicação). As Tasks 2 a 6 seguem sem esperar; a Task 7 depende do pacote publicado.

### Task 2: catálogo com `tenantLogin` e nome nos vínculos (api-auth-presencia)

**Files:**
- Modify: `src/shared/config/clients.ts` (`tenantLogin: z.boolean().default(false)` no `clientSchema`), `src/modules/catalog/**` (ler e gravar `tenantLogin` em `products/{produto}`; CLI de cadastro aceita a opção), `src/modules/access/application/derived-claims.ts` (vínculo com `name`, vindo de `workspaceNames`), `docs/` do catálogo
- Test: specs ao lado de `clients.ts`, `derived-claims.ts` e do catálogo

**Interfaces:**
- Produces: `ClientConfig.tenantLogin: boolean`; claim `<produto>Memberships: { companyId: string; role: string; name: string }[]` (workspace sem nome fica de fora).

- [ ] **Step 1: Testes que falham:** `client sem tenantLogin vale false`; `catálogo grava e lê tenantLogin`; `vínculos trazem o nome da empresa`; `vínculo de workspace sem nome fica de fora`; `produto bloqueado continua fora`.
- [ ] **Step 2:** `npm test -- clients derived-claims catalog` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Verificação completa do auth → PASS.
- [ ] **Step 5:** Commit `feat(catalogo): login por empresa no catálogo e nome nos vínculos`.

### Task 3: token emitido para a empresa (api-auth-presencia)

**Files:**
- Modify: `src/modules/oidc/infrastructure/provider/provider.factory.ts` (`extraParams: ['tenant']`), `grants.ts` (escolha da empresa e concessão presa a ela), `accounts.ts` (`extraTokenClaims` com `tenant` e `tenantName`), `docs/adr/` (nova ADR "login por empresa")
- Create: `src/modules/oidc/application/tenant-choice.ts`
- Test: `tenant-choice.spec.ts`, specs do provedor e um e2e do fluxo de autorização

**Interfaces:**
- Consumes: `ClientConfig.tenantLogin`, `AccessDirectory.membershipsOf`, `workspaceNames` (Task 2).
- Produces: `chooseTenant(requested: string | undefined, memberships: { workspaceId: string }[]): { ok: true; tenant: string } | { ok: false; error: 'invalid_request' | 'access_denied' | 'tenant_required' }`.

- [ ] **Step 1: Testes que falham:**
  - `chooseTenant`: UUID v4 com vínculo → ok; sem vínculo → `access_denied`; não UUID v4 → `invalid_request`; ausente com uma empresa → essa; ausente com várias → `tenant_required`; ausente sem nenhuma → `access_denied`.
  - Fluxo: `access token de client com tenantLogin traz tenant e tenantName`; `trocar de tenant na mesma sessão cria concessão nova e não reaproveita a outra empresa`; `refresh mantém o tenant`; `refresh depois de perder o vínculo falha como acesso revogado`; `client sem tenantLogin não recebe tenant nem erro novo`.
- [ ] **Step 2:** `npm test -- tenant` → FAIL.
- [ ] **Step 3:** Implementar. Os erros voltam ao `redirect_uri` do client como `error=<código>`. A escolha só roda para client com `tenantLogin`. O mecanismo para prender a empresa à concessão é de quem implementa (desenho: "O que fica com quem implementa").
- [ ] **Step 4:** Verificação completa do auth → PASS. Ligar `tenantLogin` da NODU no catálogo dos emuladores.
- [ ] **Step 5:** ADR e commit `feat(oidc): access token emitido para a empresa escolhida`; push.

### Task 4: a empresa vem do token (api-nodu)

**Files:**
- Modify: `src/domain/auth/access-token.gateway.ts`, `src/infrastructure/auth/{access-token.verifier.ts,memberships-claim.ts}`, `src/presentation/auth/{authentication.guard.ts,auth-request.types.ts}`, `src/application/profiles/provision-profile.service.ts`, `src/presentation/me/{me.controller.ts,me.mapper.ts}`, `src/config/env.schema.ts`, `.env.example`, `README.md`
- Create: `src/domain/workspace/workspace-id.ts`, `src/presentation/auth/current-workspace.decorator.ts`
- Delete: `src/application/access/nodu-product.ts` (`NODU_WORKSPACE`; `NODU_PRODUCT_ID` vai para o módulo do webhook), `src/presentation/access/nodu-workspace.provider.ts`
- Test: specs ao lado; `test/e2e/{authentication,me}.e2e-spec.ts`

**Interfaces:**
- Produces: `WorkspaceId` (`parseWorkspaceId(value: unknown): string | null`, UUID v4); `VerifiedPerson.tenant: { id: string; name: string } | null`; `VerifiedPerson.memberships: { companyId: string; role: string; name: string }[]`; `AuthenticatedRequest.workspace?: { id: string; name: string }`; decorator `@CurrentWorkspace()`; `ProvisionProfileService.execute(person, workspaceId)`; `/me` com `workspace: { id, name }` e `workspaces: { id, name }[]` (ordem `localeCompare` pt-BR do nome).
- Sai do env: `NODU_WORKSPACE_ID` e `NODU_WORKSPACE_NAME`.

- [ ] **Step 1: Testes que falham:** `token sem tenant é 401`; `tenant sem vínculo é 403 ACCESS_NOT_GRANTED`; `papel vem do vínculo do tenant`; `/me devolve a empresa do token e a lista das empresas em ordem alfabética`; `env sem NODU_WORKSPACE_ID valida`.
- [ ] **Step 2:** `npm test -- auth me provision` e `npm run test:e2e -- authentication me` → FAIL.
- [ ] **Step 3:** Implementar (perfis ainda globais no banco; a Task 5 separa).
- [ ] **Step 4:** Verificação completa da api-nodu → PASS.
- [ ] **Step 5:** Commit `feat(multiempresa): empresa vinda do token`.

### Task 5: dados por empresa (api-nodu)

**Files:**
- Modify: `prisma/schema.prisma` + migração `20261217120000_workspace_por_registro`, `src/domain/profiles/profile.entity.ts` (`workspaceId`), `src/domain/repositories/*.interface.ts`, `src/infrastructure/persistence/*.prisma.repository.ts` e mapper, `src/application/**` (todos os casos de uso recebem `workspaceId`), controllers de `users`, `audit`, `profiles`, `me` (passam `@CurrentWorkspace()`), `src/domain/audit/audit-entry.ts`, `src/domain/access-log/*`
- Test: specs ao lado; `test/e2e/{profile-repository,users,audit,profile-audit,append-only}.e2e-spec.ts`; novo `test/e2e/tenant-isolation.e2e-spec.ts`

**Interfaces:**
- Consumes: `@CurrentWorkspace()` (Task 4).
- Produces: `workspace_id uuid not null` em `profiles`, `audit_log`, `access_log`, `access_events_applied`; únicos `(workspace_id, auth_sub)`, `(workspace_id, firebase_uid)`, `(workspace_id, email)`; índices `(workspace_id, created_at)` e `(workspace_id, occurred_at)`. Todo método de repositório recebe `workspaceId` como primeiro argumento (ex.: `findById(workspaceId, id)`, `list(workspaceId, filter)`, `countActive(workspaceId)`).
- A migração cria as colunas obrigatórias direto (sem preservar dados, decisão do dono) e falha se alguma das quatro tabelas tiver linhas.

- [ ] **Step 1: Testes que falham:**
  - `tenant-isolation`: com duas empresas, a lista de usuários, a auditoria, os acessos e os nomes de perfis de uma não mostram a outra; `PATCH /users/:id` e arquivar/restaurar com id da outra empresa dão 404.
  - `mesmo e-mail em duas empresas cria dois perfis`; a regra do último Proprietário mora no auth; a api-nodu testa que `countActive` conta só a empresa atual.
- [ ] **Step 2:** `npm run test:e2e -- tenant-isolation` → FAIL.
- [ ] **Step 3:** Implementar; recriar o banco local de desenvolvimento.
- [ ] **Step 4:** Verificação completa da api-nodu → PASS.
- [ ] **Step 5:** Commit `feat(multiempresa): dados separados por empresa`.

### Task 6: webhook por empresa (api-nodu)

**Files:**
- Modify: `src/presentation/access-events/{access-events.controller.ts,access-events.module.ts,access-events.schemas.ts}`, `src/application/access/apply-access-event.service.ts`, `src/domain/access/access-event.ts`, repositório de eventos
- Test: `apply-access-event.service.spec.ts`, `test/e2e/access-events.e2e-spec.ts`

**Interfaces:**
- Consumes: repositórios com `workspaceId` (Task 5).
- Produces: evento com `productId = 'nodu'` de qualquer workspace UUID v4 é aplicado no perfil daquela empresa; outro produto → 204 sem gravar; o "evento mais antigo" e o "já visto" passam a ser por `(workspace_id, identity_id)`.

- [ ] **Step 1: Testes que falham:** `evento de outra empresa NODU cria o perfil nela`; `evento da empresa B não altera o perfil da mesma pessoa na empresa A`; `evento de outro produto é 204 sem gravar`; `workspaceId que não é UUID v4 é 400`.
- [ ] **Step 2:** `npm test -- access-event` e `npm run test:e2e -- access-events` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Verificação completa → PASS.
- [ ] **Step 5:** Commit `feat(multiempresa): eventos de acesso de todas as empresas`; push da api-nodu.

### Task 7: sessão por empresa no web-nodu

**Files:**
- Modify: `package.json` (`@usepresencia/auth@^0.3.0`), `src/app/api/auth/{login,callback}/route.ts`, `src/app/page.tsx`, `src/lib/auth/{paths.ts,access-management.ts}`, `src/lib/api/schemas/me.ts`, `src/config/env.server.ts`, `src/proxy.ts`, `.env.example`, `README.md`
- Create: `src/lib/auth/tenant-cookie.ts`
- Delete: `src/app/(auth)/sem-ambiente/`
- Test: testes ao lado de cada arquivo

**Interfaces:**
- Consumes: `startLogin({ returnTo, tenant })`, `FinishedLogin.tenant`, `WebAuthError` `TENANT_REQUIRED` e `ACCESS_DENIED` com `tenant` (Task 1); `/me` com `workspace` e `workspaces` (Task 4).
- Produces: `TENANT_COOKIE = 'nodu-tenant'`; `tenantLoginPath(tenant: string, returnTo?: string): string` (`/api/auth/login?empresa=<id>&returnTo=<caminho>`); `meSchema.workspace.id` e `workspaces[].id` como UUID v4.
- Regras: login usa `empresa` da query (UUID v4) ou, sem ela, o `nodu-tenant`; callback grava `nodu-tenant` com `FinishedLogin.tenant`; `TENANT_REQUIRED` → tela de produtos; `ACCESS_DENIED` com `tenant` → apaga `nodu-tenant` e vai à tela de produtos; `ACCESS_DENIED` sem `tenant` → acesso negado (como hoje). Raiz com `?empresa=` igual à da sessão → Início; diferente → `tenantLoginPath`; inválido → Início.

- [ ] **Step 1: Testes que falham:** um por regra acima, mais `access-management usa a empresa do /me` e `env sem NODU_WORKSPACE_ID valida`.
- [ ] **Step 2:** `npm test -- auth page access-management` → FAIL.
- [ ] **Step 3:** Implementar; apagar o `/sem-ambiente` e o caminho dele no proxy.
- [ ] **Step 4:** Verificação completa do web-nodu → PASS.
- [ ] **Step 5:** Commit `feat(multiempresa): sessão presa à empresa e troca com novo login`.

### Task 8: seletor de empresa e botão de setor na barra

**Files:**
- Create: `src/lib/_components/shell/tenant-switcher.tsx` (+ teste)
- Modify: `src/lib/_components/shell/{sidebar.tsx,panel-switcher.tsx}` e testes, `docs/adr/0003-shell-com-um-painel-por-vez.md` (revisão), `docs/superpowers/specs/2026-12-16-m01-4-shell-inicio-menu-design.md` (nota de que o seletor de painel virou botão de setor)

**Interfaces:**
- Consumes: `me.workspace`, `me.workspaces`, `tenantLoginPath` (Task 7).
- Produces: `TenantSwitcher({ current, workspaces }: { current: { id: string; name: string }; workspaces: readonly { id: string; name: string }[] })`: uma empresa → só o nome; várias → botão com seta e dropdown das outras (links para `tenantLoginPath(id, '/inicio')`), `aria-expanded`, Escape fecha e devolve o foco, clique fora fecha, desativado após escolher. `PanelSwitcher` sai do cabeçalho e vira o botão de setor abaixo do divisor: ícone e nome do painel atual com seta, lista "Ir para <Painel>"; só com mais de um painel; recolhida, só o ícone com `title`.
- Visual: ler `Select/Item`, `Menu/Item` e `Sidebar` no Penpot MCP.

- [ ] **Step 1: Testes que falham:** `com uma empresa mostra só o nome`; `com duas abre o dropdown com a outra e o link de login dela`; `Escape e clique fora fecham`; `botão de setor some com um painel`; `com dois painéis lista Ir para Operacional`; `cabeçalho não tem mais o seletor de painel`.
- [ ] **Step 2:** `npm test -- shell` → FAIL.
- [ ] **Step 3:** Implementar e revisar a ADR 0003.
- [ ] **Step 4:** Verificação completa → PASS.
- [ ] **Step 5:** Commit `feat(shell): seletor de empresa e botão de setor`.

### Task 9: ADR, rastreio e conferência de ponta a ponta

**Files:**
- Create: `api-nodu/docs/adr/0012-nodu-multiempresa.md`
- Modify: `api-nodu/docs/requisitos.md` (RNF-036: nota de que a base multiempresa entrou no M01.5)

- [ ] **Step 1:** ADR 0012 (empresa no token, dados por empresa, fim do `NODU_WORKSPACE_ID`, migração sem dados) e a nota no RNF-036.
- [ ] **Step 2:** Abrir uma issue em cada repositório tocado (api-nodu, web-nodu, api-auth-presencia, auth-sdk) com milestone, rótulos e assignee, citando o desenho; ligar os commits a elas nos PRs.
- [ ] **Step 3:** Nos emuladores, criar uma segunda empresa com a NODU (CLI de acesso do auth) e dar vínculo à proprietária local nas duas.
- [ ] **Step 4:** Conferência no navegador: entrar, ver o dropdown com as duas empresas, trocar sem pedir senha, conferir que usuários e registro mudam de empresa, voltar, ver a barra com uma empresa só para quem tem uma, e o botão de setor só para quem tem mais de um painel. Capturas no scratchpad.
- [ ] **Step 5:** Verificação completa nos quatro repositórios; commit `docs(multiempresa): ADR da NODU multiempresa`; push das branches; comentar nas issues e na web#3 o que entrou.
