# M01, plano 1: login central, identidade e autorização (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a equipe entra na NODU pelo login central, a API reconhece a pessoa (criando o perfil no primeiro acesso) e decide o que ela pode ver por papel, painel e financeiro.

**Architecture:** o web-nodu é BFF: faz o login com `@usepresencia/auth/web` (código + PKCE, sessão cifrada no Redis, cookie `httpOnly`) e chama a api-nodu só no servidor, com `Authorization: Bearer`. A api-nodu valida o token com `@usepresencia/auth/api`, provisiona o `Profile` pelo `sub` e aplica as políticas de acesso do domínio em guards globais. Toda regra de papel vive em `src/domain/access`, sem Nest.

**Tech Stack:** NestJS 12, Prisma 7 (PostgreSQL), zod 4, Vitest 4, `@usepresencia/auth` 0.2.x, Next.js 16.5 (App Router), React 19.2, ioredis.

**Spec:** issues da M01 `api-nodu#1` (identidade e perfis), `api-nodu#2` (autorização), `web-nodu#1` (login no BFF); requisitos em [`docs/requisitos.md`](../requisitos.md) (RF-001, RF-002, RF-005, RF-006, RF-007, RF-011, RF-012, RN-001 a RN-006, RN-008, RN-009, RNF-001, RNF-002); convenções em `nodu/codigo/convencoes.md` (seções 3, 4, 5, 9, 10, 11 e 12); levantamento em [`docs/legado/plataforma.md`](../legado/plataforma.md).

**Sequência da M01** (um plano por vez, todos na branch `milestone/01-fundacao` das duas repos):

1. **Este plano:** login, identidade e autorização.
2. Administração de usuários e acessos (`api#3`, `web#2`) e auditoria (`api#6`, `web#5`) com exclusão lógica (`api#7`).
3. Configurações editáveis (`api#4`, `web#4`) e calendário útil (`api#5`).
4. Shell, início e menu (`web#3`).
5. Segurança (`api#8`, `web#6`) e observabilidade (`api#9`, `web#7`).
6. Retrato do banco de produção (`api#10`): depende de acesso somente leitura ao Supabase, liberado pelo dono.

## Pré-requisitos (fora do código, feitos por quem administra a org e o auth)

- [x] **P1.** No GitHub: Packages > `@usepresencia/auth` > Package settings > Manage Actions access: adicionar `api-nodu` e `web-nodu` com leitura. Sem isso o `npm ci` do CI falha.
- [x] **P2.** No `api-auth-presencia`, cadastrar o produto `nodu` no catálogo `products/{produto}` do Firestore (`docker exec -i auth-api node scripts/products.mjs save < nodu.json`): `clientId` `web-nodu`, callback `https://nodu.web.presencia.com.br/api/auth/callback` e `http://localhost:3000/api/auth/callback`, retorno do logout `https://nodu.web.presencia.com.br` e `http://localhost:3000`, resource `urn:presencia:api-nodu`, audience `api-nodu`, scope `api`. E-mail e nome já vão no token de acesso. O segredo fica na VPS em `/srv/auth/secrets/web-nodu.client-secret` e vai para o `AUTH_CLIENT_SECRET` do `.env.local` do web.
- [x] **P3.** Redis local para o web: `docker compose up -d redis` na web-nodu (porta 6380).

## Global Constraints

- Branch: `milestone/01-fundacao`, derivada da `develop`, nas duas repos. Sem worktree e sem branch por issue.
- Commits: `npm run commit`, só a linha de título, `tipo(escopo): descrição`, escopo em português kebab-case (`autenticacao`, `perfis`, `permissoes`, `erros`). Sem corpo, sem rodapé, sem `Co-Authored-By`.
- Todo arquivo de código começa com bloco JSDoc com `@module <nome-do-arquivo-sem-extensão>` e `@author presencia.com.br`; exportados com JSDoc de uma linha.
- Identificadores em inglês; textos de interface, mensagens de erro, descrições de teste e comentários em português. Sem travessões (— ou –) em nenhum texto.
- Teste que cobre uma regra cita o requisito na descrição: `it('RN-002: ...')`.
- API: imports com `@/` e sufixo `.js`; domínio sem Nest, Prisma ou HTTP; um caso de uso por arquivo `<verbo>-<substantivo>.service.ts`; repositório por interface (`*.repository.interface.ts`) injetado por token.
- Web: o navegador nunca recebe token nem chama a API; toda resposta da API passa por schema zod; arquivos que leem segredo importam `server-only`.
- Mensagens ao usuário (convenções, seção 11): erro técnico nunca chega à tela; 500 responde `Não foi possível concluir esta operação.`
- Antes de cada commit passam: API `npm run lint && npm run typecheck && npm test && npm run knip`; web `npm run lint && npm run typecheck && npm test && npm run knip`.
- Instalar pacotes `@usepresencia/*` com `NODE_AUTH_TOKEN` (escopo `read:packages`) exportado.

## Decisões deste plano (viram a ADR 0006 na Task 9)

- **Identidade:** o perfil é localizado pelo `sub` do token (`Profile.authSub`, único). O `id` do perfil é um UUID próprio da NODU; a correspondência com os ids do Supabase é da M11.
- **Valores de papel, painel e tela em inglês** no código, na API e no banco: papéis `owner`, `sales`, `strategy`, `performance` (legado: admin, comercial, estrategia, performance); painéis `sales`, `operations`, `traffic`; telas ocultáveis `sales`, `operations`, `traffic`, `financial`, `dashboards`; níveis `full`, `read` (o nível `status` do legado não é concedido por nenhum papel no código atual e fica fora).
- **Primeiro proprietário:** `INITIAL_OWNER_EMAILS` (lista separada por vírgula). Perfil novo cujo e-mail verificado está na lista nasce com `['owner']`; os demais nascem sem papéis (RN-008).
- **Regra de financeiro:** porta o comportamento do legado (RN-003: owner, strategy e sales em qualquer método). A regra por método depende de decisão do dono (task T-20 da issue `api#2`) e só muda por nova ADR.
- **Filtro por cliente (RN-005):** só a normalização da lista entra aqui; a aplicação nos repositórios entra junto com o primeiro agregado de cliente (M03), para não criar código sem uso.
- **Requisitos atendidos pelo login central** (a NODU não tem tela de login nem fatores próprios): RF-003, RF-004, RN-010 e RN-011. O registro mestre passa a dizer isso.

## Review Focus

1. **Primeiro acesso em paralelo:** duas requisições do mesmo usuário novo ao mesmo tempo devem resultar em um único perfil e duas respostas 200, nunca 500 por chave duplicada (teste na Task 4).
2. **Token sem e-mail:** responde 401 `UNAUTHORIZED`, não 500 (teste na Task 6).
3. **E-mail de proprietário inicial não verificado:** perfil nasce sem papéis; `emailVerified: false` nunca dá owner (teste na Task 5).
4. **Perfil ativo sem papéis:** `GET /me` responde 200 com todos os painéis `null` (o web mostra o estado vazio); só perfil inativo ou arquivado recebe 403 `ACCESS_NOT_GRANTED` (testes nas Tasks 6 e 8).
5. **Volta depois do login para endereço externo:** `returnTo` como `//exemplo.com` ou `https://exemplo.com` é descartado pelo proxy e o login volta para `/inicio` (teste na Task 13).

## Desvios na execução

O plano abaixo segue como foi escrito; estas mudanças valem por cima dele.

- **Token sem e-mail:** responde 403 `ACCESS_NOT_GRANTED`, não 401 ([ADR 0008](../adr/0008-token-sem-email-e-acesso-nao-liberado.md)).
- **Erros HTTP:** não existe `CodedHttpException`. O domínio lança `DomainError` com o código, e o status HTTP de cada código fica em `src/presentation/errors/status-for-code.ts`, fora do domínio. Entrou o código `SERVICE_UNAVAILABLE` (503).
- **Camadas:** guards, decorators, extração do Bearer e correlação ficam em `src/presentation/auth` e `src/presentation/common`. A verificação do token e a checagem do banco ficam atrás de contratos no domínio (`domain/auth/access-token.gateway.ts`, `domain/health/database-health.gateway.ts`), implementados na infraestrutura. `parseInitialOwners` fica em `src/application/profiles/initial-owners.ts`.
- **Clientes liberados (RN-005):** `normalizeAllowedClients` saiu por não ter uso; entra junto com a gravação dos clientes liberados pelo proprietário.
- **Membros no Firestore:** a API grava a pessoa em `workspaces/{NODU_WORKSPACE_ID}/products/nodu/members/{uid}` para a tela de produtos do login central ([ADR 0009](../adr/0009-nodu-na-tela-de-produtos-do-login-central.md)); no vínculo por e-mail, o uid antigo sai da lista.
- **Retorno do login (web):** sem caminho pedido, o callback leva à tela `/produtos` do login central, e não a `/inicio`; perfil com acesso não liberado vai a `/acesso-negado`, cujo link de saída usa `logoutAction`. A sessão é lida pelo SDK (`webAuth().getAccessToken`), sem `readSessionId()`.

---

## Parte A: api-nodu

### Task 1: Erros de domínio e filtro global de exceções

**Files:**
- Create: `src/domain/errors/error-codes.ts`, `src/domain/errors/domain-error.ts`
- Create: `src/presentation/errors/exception-classifier.ts`, `src/presentation/filters/global-exception.filter.ts`
- Modify: `src/app.setup.ts` (registrar o filtro)
- Test: `src/domain/errors/error-codes.spec.ts`, `src/presentation/errors/exception-classifier.spec.ts`, `src/presentation/filters/global-exception.filter.spec.ts`

**Interfaces:**
- Produces:
  - `const ErrorCode = { VALIDATION_ERROR, UNAUTHORIZED, FORBIDDEN, NOT_FOUND, CONFLICT, INTERNAL_ERROR, ACCESS_NOT_GRANTED, PANEL_FORBIDDEN, FINANCIAL_FORBIDDEN, PROFILE_NAME_INVALID } as const; type ErrorCode`
  - `statusForCode(code: ErrorCode): number` (400, 401, 403, 404, 409, 500, 403, 403, 403, 400 na ordem acima)
  - `class DomainError extends Error { constructor(readonly code: ErrorCode, message: string) }`
  - `class CodedHttpException extends HttpException { constructor(status: number, readonly code: ErrorCode, message: string) }` (no mesmo arquivo do classificador)
  - `classifyException(exception: unknown): { status: number; code: ErrorCode }`
  - `class GlobalExceptionFilter implements ExceptionFilter`: resposta `{ statusCode, message, code, correlationId }`; em 5xx `message` é `Não foi possível concluir esta operação.` e o detalhe vai só para o `Logger`.

- [x] **Step 1: testes que falham**

```ts
it('mapeia código para status HTTP', () => {
    expect(statusForCode(ErrorCode.ACCESS_NOT_GRANTED)).toBe(403);
    expect(statusForCode(ErrorCode.PROFILE_NAME_INVALID)).toBe(400);
});
it('classifica DomainError pelo código e erro desconhecido como 500', () => {
    expect(classifyException(new DomainError(ErrorCode.PANEL_FORBIDDEN, 'x'))).toEqual({ status: 403, code: 'PANEL_FORBIDDEN' });
    expect(classifyException(new Error('boom'))).toEqual({ status: 500, code: 'INTERNAL_ERROR' });
    expect(classifyException(new NotFoundException())).toEqual({ status: 404, code: 'NOT_FOUND' });
});
it('RNF-007: em erro 500 não expõe a mensagem interna', () => {
    // host falso com response.status().json() espionados
    filter.catch(new Error('senha do banco'), host);
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 500, code: 'INTERNAL_ERROR', message: 'Não foi possível concluir esta operação.' }));
});
it('em erro 4xx de domínio devolve a mensagem e o código', () => { /* DomainError(PROFILE_NAME_INVALID, 'O nome precisa ter de 2 a 80 caracteres.') → 400 com essa mensagem */ });
```

- [x] **Step 2:** `npx vitest run src/domain/errors src/presentation` → FAIL (módulos inexistentes).
- [x] **Step 3:** implementar os quatro arquivos; o filtro lê o correlation id do cabeçalho de resposta (`CORRELATION_HEADER`, já existente) e registra `[MÉTODO] url → status (correlationId)` no `Logger`; `configureApp` chama `app.useGlobalFilters(new GlobalExceptionFilter())`.
- [x] **Step 4:** `npm test` → PASS; `npm run test:e2e` → health continua 200.
- [x] **Step 5:** `git commit -m "feat(erros): códigos de erro e filtro global sem detalhe interno"`

### Task 2: Políticas de acesso por papel, painel e tela

**Files:**
- Create: `src/domain/access/role.ts`, `src/domain/access/panel.ts`, `src/domain/access/screen.ts`, `src/domain/access/access.policy.ts`
- Test: `src/domain/access/access.policy.spec.ts`

**Interfaces:**
- Produces:
  - `const ROLES = ['owner', 'sales', 'strategy', 'performance'] as const; type Role`
  - `const PANELS = ['sales', 'operations', 'traffic'] as const; type Panel`; `type AccessLevel = 'full' | 'read'`
  - `const SCREENS = ['sales', 'operations', 'traffic', 'financial', 'dashboards'] as const; type Screen`
  - `panelLevel(roles: readonly Role[], panel: Panel, hiddenScreens: readonly Screen[]): AccessLevel | null`
  - `meetsLevel(actual: AccessLevel | null, required: AccessLevel): boolean` (`full` atende `read`)
  - `canSeeFinancial(roles: readonly Role[], hiddenScreens: readonly Screen[]): boolean`
  - `normalizeAllowedClients(roles: readonly Role[], ids: readonly string[] | null): string[] | null`

Matriz (RN-002): sales → owner e sales `full`, strategy `read`; operations → owner e strategy `full`, performance `read`; traffic → owner e performance `full`, strategy `read`. Nível = o melhor entre os papéis (RN-001). Tela oculta com o mesmo nome do painel zera o nível (RN-004). Financeiro (RN-003): owner, strategy ou sales e tela `financial` não oculta. `normalizeAllowedClients`: owner → `null`; lista vazia → `null`; senão a lista sem repetidos (RN-005).

- [x] **Step 1: testes que falham**, com `it.each` cobrindo a matriz inteira (cada papel × cada painel) e:

```ts
it('RN-001: vale o melhor nível entre os papéis', () => {
    expect(panelLevel(['performance', 'strategy'], 'traffic', [])).toBe('full');
});
it('RN-004: tela oculta só esconde, nunca libera', () => {
    expect(panelLevel(['owner'], 'sales', ['sales'])).toBeNull();
    expect(panelLevel(['performance'], 'sales', [])).toBeNull();
});
it('RN-003: performance nunca vê financeiro; owner com financeiro oculto também não', () => {
    expect(canSeeFinancial(['performance'], [])).toBe(false);
    expect(canSeeFinancial(['owner'], ['financial'])).toBe(false);
    expect(canSeeFinancial(['sales'], [])).toBe(true);
});
it('RN-005: lista vazia vale todos e owner ignora a restrição', () => {
    expect(normalizeAllowedClients(['strategy'], [])).toBeNull();
    expect(normalizeAllowedClients(['owner'], ['a'])).toBeNull();
    expect(normalizeAllowedClients(['strategy'], ['a', 'a', 'b'])).toEqual(['a', 'b']);
});
it('sem papéis não há acesso a nenhum painel', () => { /* [] em cada painel → null */ });
```

- [x] **Step 2:** `npx vitest run src/domain/access` → FAIL.
- [x] **Step 3:** implementar; a matriz é um `Record<Panel, Partial<Record<Role, AccessLevel>>>` constante em `access.policy.ts`.
- [x] **Step 4:** `npx vitest run src/domain/access` → PASS; cobertura de ramos 100% neste arquivo (`npm run test:cov`).
- [x] **Step 5:** `git commit -m "feat(permissoes): matriz de acesso por papel, painel e tela"`

### Task 3: Entidade Profile

**Files:**
- Create: `src/domain/profiles/profile.entity.ts`, `src/domain/profiles/profile-name.ts`
- Test: `src/domain/profiles/profile.entity.spec.ts`, `src/domain/profiles/profile-name.spec.ts`

**Interfaces:**
- Consumes: `Role`, `Screen`, `normalizeAllowedClients` (Task 2); `DomainError`, `ErrorCode` (Task 1).
- Produces:
  - `type ProfileProps = { id: string; authSub: string; email: string; name: string; roles: Role[]; active: boolean; archivedAt: Date | null; hiddenScreens: Screen[]; allowedClientIds: string[] | null; createdAt: Date; updatedAt: Date }`
  - `class Profile`: `static create(input: { id: string; authSub: string; email: string; name: string; roles: Role[]; now: Date }): Profile`, `static restore(props: ProfileProps): Profile`, getters de todas as props, `rename(name: string, now: Date): void`, `isBlocked(): boolean` (inativo ou arquivado), `toProps(): ProfileProps`
  - `parseProfileName(raw: string): string` (apara espaços; 2 a 80 caracteres; senão `DomainError(PROFILE_NAME_INVALID, 'O nome precisa ter de 2 a 80 caracteres.')`)
  - `displayNameFrom(name: string | undefined, email: string): string` (nome do token aparado, senão a parte do e-mail antes do `@`, cortados em 80)

- [x] **Step 1: testes que falham**

```ts
it('RN-006: nome com 2 a 80 caracteres, sem espaços nas pontas', () => {
    expect(parseProfileName('  Ana  ')).toBe('Ana');
    expect(() => parseProfileName('A')).toThrow(DomainError);
    expect(() => parseProfileName('x'.repeat(81))).toThrow('O nome precisa ter de 2 a 80 caracteres.');
});
it('RF-007: nome do token ou parte local do e-mail', () => {
    expect(displayNameFrom(undefined, 'lucas@presencia.com.br')).toBe('lucas');
    expect(displayNameFrom('  Lucas Antônio ', 'x@y.z')).toBe('Lucas Antônio');
});
it('RN-008: perfil novo nasce ativo, sem arquivamento, sem telas ocultas e vendo todos os clientes', () => {
    const p = Profile.create({ id: 'id', authSub: 'sub', email: 'a@b.c', name: 'Ana', roles: [], now });
    expect(p.toProps()).toMatchObject({ active: true, archivedAt: null, hiddenScreens: [], allowedClientIds: null, roles: [] });
});
it('fica bloqueado quando inativo ou arquivado', () => { /* restore com active false → isBlocked true; com archivedAt → true */ });
```

- [x] **Step 2:** `npx vitest run src/domain/profiles` → FAIL.
- [x] **Step 3:** implementar.
- [x] **Step 4:** → PASS.
- [x] **Step 5:** `git commit -m "feat(perfis): entidade de perfil com regras de nome"`

### Task 4: Persistência do perfil (Prisma)

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/<timestamp>_profiles/migration.sql` (gerado)
- Create: `src/domain/profiles/profile.repository.interface.ts`
- Create: `src/infrastructure/persistence/profile.prisma.mapper.ts`, `src/infrastructure/persistence/profile.prisma.repository.ts`, `src/infrastructure/persistence/persistence.tokens.ts`, `src/infrastructure/persistence/persistence.module.ts`
- Test: `src/infrastructure/persistence/profile.prisma.mapper.spec.ts`, `test/e2e/profile-repository.e2e-spec.ts`

**Interfaces:**
- Consumes: `Profile`, `ProfileProps` (Task 3).
- Produces:
  - `interface IProfileRepository { findByAuthSub(authSub: string): Promise<Profile | null>; findById(id: string): Promise<Profile | null>; createIfAbsent(profile: Profile): Promise<Profile>; save(profile: Profile): Promise<void>; findNames(ids: readonly string[]): Promise<{ id: string; name: string }[]> }`
  - `const PROFILE_REPOSITORY = Symbol('IProfileRepository')`
  - `PersistenceModule` (global) exportando `PROFILE_REPOSITORY` → `ProfilePrismaRepository`
  - Mapper: `toDomain(row: PrismaProfile): Profile`, `toPersistence(profile: Profile): Prisma.ProfileUncheckedCreateInput`

Modelo:

```prisma
enum Role {
  owner
  sales
  strategy
  performance
}

enum Screen {
  sales
  operations
  traffic
  financial
  dashboards
}

model Profile {
  id               String    @id @db.Uuid
  authSub          String    @unique @map("auth_sub")
  email            String    @unique
  name             String
  roles            Role[]
  active           Boolean   @default(true)
  archivedAt       DateTime? @map("archived_at")
  hiddenScreens    Screen[]  @map("hidden_screens")
  restrictClients  Boolean   @default(false) @map("restrict_clients")
  allowedClientIds String[]  @map("allowed_client_ids") @db.Uuid
  createdAt        DateTime  @default(now()) @map("created_at")
  updatedAt        DateTime  @updatedAt @map("updated_at")

  @@map("profiles")
}
```

`allowedClientIds = null` no domínio ↔ `restrictClients = false` e lista vazia no banco.

- [x] **Step 1: testes que falham**: mapper (ida e volta preserva `allowedClientIds` `null` e lista) e e2e do repositório:

```ts
it('cria uma vez só quando dois primeiros acessos chegam juntos', async () => {
    const [a, b] = await Promise.all([repo.createIfAbsent(novo('sub-1')), repo.createIfAbsent(novo('sub-1', 'outro-id'))]);
    expect(a.id).toBe(b.id);
    expect(await prisma.profile.count({ where: { authSub: 'sub-1' } })).toBe(1);
});
it('RF-012: devolve só id e nome dos ids pedidos', async () => { /* dois perfis, pede um → [{ id, name }] */ });
```

- [x] **Step 2:** `npm run test:e2e` → FAIL.
- [x] **Step 3:** com o Postgres do compose de pé, `npx prisma migrate dev --name profiles`; implementar o repositório; `createIfAbsent` usa `upsert` por `authSub` com `update: {}` e devolve o registro gravado. Limpar `profiles` no `beforeEach` do e2e.
- [x] **Step 4:** `npm test && npm run test:e2e` → PASS.
- [x] **Step 5:** `git commit -m "feat(perfis): persistência de perfis no Prisma"`

### Task 5: Casos de uso de perfil

**Files:**
- Create: `src/application/profiles/provision-profile.service.ts`, `src/application/profiles/rename-own-profile.service.ts`, `src/application/profiles/list-profile-names.service.ts`
- Modify: `src/config/env.schema.ts` (`AUTH_ISSUER: z.url()`, `INITIAL_OWNER_EMAILS: z.string().optional()`), `.env.example`, `test/e2e/setup-env.ts`
- Create: `src/config/initial-owners.config.ts` (`parseInitialOwners(raw: string | undefined): Set<string>`, e-mails em minúsculas)
- Test: um `*.spec.ts` ao lado de cada arquivo, com repositório falso em memória

**Interfaces:**
- Consumes: `IProfileRepository`, `PROFILE_REPOSITORY` (Task 4); `Profile`, `displayNameFrom`, `parseProfileName` (Task 3).
- Produces:
  - `type AuthenticatedIdentity = { sub: string; email?: string; emailVerified: boolean; name?: string }`
  - `ProvisionProfileService.execute(identity: AuthenticatedIdentity): Promise<Profile>` (sem e-mail → `DomainError(UNAUTHORIZED, 'Sua conta não informou um e-mail.')`)
  - `RenameOwnProfileService.execute(profileId: string, name: string): Promise<Profile>`
  - `ListProfileNamesService.execute(ids: readonly string[]): Promise<{ id: string; name: string }[]>` (até 200 ids, sem repetidos)
  - Os três recebem o relógio pelo token `CLOCK` (criar `src/domain/clock.ts` `interface IClock { now(): Date }` e `src/infrastructure/time/system-clock.ts`, `time.module.ts`, `time.tokens.ts`).

- [x] **Step 1: testes que falham**

```ts
it('RF-007: devolve o perfil existente sem criar outro', ...);
it('RN-008: perfil novo nasce sem papéis', async () => {
    expect((await service.execute({ sub: 's', email: 'ana@x.com', emailVerified: true })).roles).toEqual([]);
});
it('primeiro proprietário: e-mail verificado da lista nasce proprietário', async () => { /* INITIAL_OWNER_EMAILS='Lucas@Presencia.com.br' e email 'lucas@presencia.com.br' → ['owner'] */ });
it('primeiro proprietário: e-mail não verificado nunca vira proprietário', async () => { /* emailVerified false → [] */ });
it('recusa identidade sem e-mail', async () => { await expect(service.execute({ sub: 's', emailVerified: true })).rejects.toMatchObject({ code: 'UNAUTHORIZED' }); });
it('RN-006: a pessoa só renomeia o próprio perfil, com nome válido', ...);
```

- [x] **Step 2:** → FAIL. **Step 3:** implementar e registrar `TimeModule` no `AppModule`. **Step 4:** → PASS.
- [x] **Step 5:** `git commit -m "feat(perfis): provisionamento no primeiro acesso e renomear o próprio perfil"`

### Task 6: Verificação do token e guard global de autenticação

**Files:**
- Modify: `package.json` (`npm i @usepresencia/auth@^0.2.0`)
- Create: `src/infrastructure/auth/access-token.verifier.ts`, `bearer-token.ts`, `public.decorator.ts`, `is-public-route.ts`, `authentication.guard.ts`, `auth-request.types.ts`, `current-profile.decorator.ts`, `auth.module.ts`
- Modify: `src/app.module.ts` (`AuthModule`, `PersistenceModule`, `APP_GUARD` → `AuthenticationGuard`), `src/presentation/health/health.controller.ts` (`@Public()`)
- Create: `test/support/auth-issuer.ts` (mesmo emissor local do Kontal, com `aud: 'api-nodu'` e `client_id: 'web-nodu'`), `test/e2e/support/test-issuer.ts`
- Test: `src/infrastructure/auth/bearer-token.spec.ts`, `src/infrastructure/auth/authentication.guard.spec.ts`, `test/e2e/authentication.e2e-spec.ts`

**Interfaces:**
- Consumes: `ProvisionProfileService` (Task 5), `ErrorCode`/`CodedHttpException` (Task 1).
- Produces:
  - `AccessTokenVerifier.verify(token: string): Promise<AuthenticatedPerson>` com `createTokenVerifier({ issuer: AUTH_ISSUER, audience: 'api-nodu', scopes: ['api'] })`; `TokenError` → 401 (`INVALID_TOKEN`, `TOKEN_EXPIRED`), 403 (`INSUFFICIENT_SCOPE`), 503 (`KEYS_UNAVAILABLE`, mensagem `Não foi possível verificar o acesso. Tente novamente.`)
  - `extractBearerToken(header: string | undefined): string`
  - `@Public()`; `type AuthenticatedRequest = Request & { profile?: Profile }`; `@CurrentProfile()` → `Profile`
  - `AuthenticationGuard`: rota pública passa; senão extrai, verifica, provisiona e grava `request.profile`; perfil bloqueado → `CodedHttpException(403, ACCESS_NOT_GRANTED, 'Seu acesso ainda não foi liberado. Fale com o proprietário.')` (RF-006; a marca configurável entra no plano 3)

- [x] **Step 1: testes que falham** (e2e, com rota de teste criada só no módulo de teste ou usando `GET /me` da Task 8; aqui use um controller de teste registrado no `Test.createTestingModule`):

```ts
it('responde 401 sem token', () => request(server).get('/api/v1/rota-teste').expect(401));
it('responde 401 para token de outra audience', () => get(issuer.sign({ sub: 's', aud: 'api-kontal', ...base })).expect(401));
it('responde 403 sem o escopo api', () => get(issuer.sign({ ...base, scope: 'outro' })).expect(403));
it('responde 401 para token sem e-mail', () => get(issuer.sign({ ...base, email: undefined })).expect(401));
it('RF-007: cria o perfil no primeiro acesso', async () => { await get(token).expect(200); expect(await prisma.profile.count()).toBe(1); });
it('RF-006: perfil inativo recebe 403 ACCESS_NOT_GRANTED', ...);
it('health continua público', () => request(server).get('/api/v1/health').expect(200));
```

`base = { sub: 'sub-1', firebase_uid: 'fb-1', firebase_project: 'demo-nodu', email: 'ana@presencia.com.br', email_verified: true, name: 'Ana' }`.

- [x] **Step 2:** → FAIL. **Step 3:** implementar; `setup-env.ts` define `AUTH_ISSUER = testIssuer.url`. **Step 4:** `npm test && npm run test:e2e` → PASS.
- [x] **Step 5:** `git commit -m "feat(autenticacao): validar o token do login central e provisionar o perfil"`

### Task 7: Guards de painel e de financeiro

**Files:**
- Create: `src/infrastructure/auth/require-panel.decorator.ts`, `require-financial.decorator.ts`, `panel-access.guard.ts`
- Modify: `src/app.module.ts` (segundo `APP_GUARD` → `PanelAccessGuard`, depois do de autenticação)
- Test: `src/infrastructure/auth/panel-access.guard.spec.ts`

**Interfaces:**
- Consumes: `panelLevel`, `meetsLevel`, `canSeeFinancial` (Task 2); `AuthenticatedRequest` (Task 6).
- Produces: `@RequirePanel(panel: Panel, level: AccessLevel = 'read')`; `@RequireFinancial()`; `PanelAccessGuard` lança `CodedHttpException(403, PANEL_FORBIDDEN, 'Você não tem acesso a esta funcionalidade.')` e `(403, FINANCIAL_FORBIDDEN, 'Você não tem acesso a esta funcionalidade.')`. Rotas sem os decorators passam. Primeiro consumidor real: rotas do Comercial (M02).

- [x] **Step 1: testes que falham**, contexto de execução falso com `Reflector` real e handler decorado; `it.each` RNF-001 cobrindo, para cada painel, um papel permitido e um negado em `read` e em `full`, e:

```ts
it('RN-002: strategy lê o Comercial mas não escreve', () => {
    expect(allows(['strategy'], { panel: 'sales', level: 'read' })).toBe(true);
    expect(() => allows(['strategy'], { panel: 'sales', level: 'full' })).toThrow('Você não tem acesso a esta funcionalidade.');
});
it('RN-003: performance é barrado no financeiro', ...);
it('rota sem exigência de painel passa para qualquer perfil autenticado', ...);
```

- [x] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** → PASS.
- [x] **Step 5:** `git commit -m "feat(permissoes): guards de painel e de financeiro na API"`

### Task 8: Rotas `/me` e `/profiles/names`

**Files:**
- Create: `src/presentation/me/me.controller.ts`, `me.module.ts`, `me.schemas.ts`, `me.mapper.ts`
- Create: `src/presentation/profiles/profile-names.controller.ts`, `profiles.module.ts`, `profile-names.schemas.ts`
- Create: `src/presentation/pipes/zod-validation.pipe.ts` (como no Kontal, 400 `VALIDATION_ERROR` com `errors` por campo)
- Test: `src/presentation/me/me.mapper.spec.ts`, `src/presentation/pipes/zod-validation.pipe.spec.ts`, `test/e2e/me.e2e-spec.ts`

**Interfaces:**
- Consumes: Tasks 2, 5, 6.
- Produces (contrato que o web consome na Task 12):

```ts
// GET /api/v1/me  e  PATCH /api/v1/me { name }
type MeResponse = {
    id: string; email: string; name: string;
    roles: Role[];
    panels: Record<Panel, AccessLevel | null>;
    financial: boolean;
    hiddenScreens: Screen[];
};
// GET /api/v1/profiles/names?ids=<uuid>,<uuid>  →  { id: string; name: string }[]
```

- [x] **Step 1: testes que falham** (e2e):

```ts
it('RF-011: devolve o próprio perfil com painéis calculados', async () => { /* owner → panels todos 'full', financial true */ });
it('perfil sem papéis recebe 200 com todos os painéis null', ...);
it('RN-006: PATCH /me troca só o nome', async () => { /* body { name: 'Ana Paula', roles: ['owner'] } → 200, roles continua [] */ });
it('PATCH /me com nome de 1 caractere responde 400 PROFILE_NAME_INVALID', ...);
it('RF-012: nomes por lista de ids; id inválido responde 400', ...);
```

- [x] **Step 2:** → FAIL. **Step 3:** implementar; schema do PATCH é `z.object({ name: z.string() }).strip()`; `ids` aceita 1 a 200 UUIDs. **Step 4:** `npm test && npm run test:e2e` → PASS.
- [x] **Step 5:** `git commit -m "feat(perfis): rotas do próprio perfil e de nomes de perfis"`

### Task 9: ADR, requisitos e README

**Files:**
- Create: `docs/adr/0006-identidade-e-papeis-da-nodu.md` (Contexto, Decisão, Consequências, Status `Aceita`) com as decisões da seção "Decisões deste plano"
- Modify: `docs/requisitos.md`: na coluna Observação de RF-003, RF-004, RN-010 e RN-011 acrescentar `Atendido pelo login central (ADR 0006).`
- Modify: `README.md`: seção "Autenticação" (emissor, audience `api-nodu`, escopo `api`, respostas 401, 403 e 503, `INITIAL_OWNER_EMAILS`)

- [x] **Step 1:** escrever os três arquivos; conferir `grep -n "[—–]" docs README.md` vazio.
- [x] **Step 2:** `git commit -m "docs(autenticacao): ADR de identidade e papéis e requisitos atendidos pelo login central"`
- [x] **Step 3:** `git push origin milestone/01-fundacao` e conferir o CI da branch verde (`gh run list -R usepresencia/api-nodu --branch milestone/01-fundacao --limit 1`).

## Parte B: web-nodu

### Task 10: Ambiente do servidor e instância de login

**Files:**
- Modify: `package.json` (`npm i @usepresencia/auth@^0.2.0 ioredis server-only zod`)
- Create: `src/config/env.server.ts`, `src/lib/auth/web-auth.ts`, `src/lib/auth/session-cookie-name.ts`, `src/lib/auth/paths.ts`
- Modify: `.env.example` (`APP_URL`, `AUTH_ISSUER`, `AUTH_CLIENT_ID=web-nodu`, `AUTH_CLIENT_SECRET`, `REDIS_URL=redis://localhost:6380/0`, `SESSION_KEY`, `NODU_API_URL=http://localhost:3333/api/v1`)
- Test: `src/config/env.server.test.ts`, `src/lib/auth/paths.test.ts`, `src/lib/auth/session-cookie-name.test.ts`

**Interfaces:**
- Produces:
  - `serverEnv(): ServerEnv` (zod, em cache; mensagem cita o nome da variável, nunca o valor); `type ServerEnv = { APP_URL; AUTH_ISSUER; AUTH_CLIENT_ID; AUTH_CLIENT_SECRET; REDIS_URL; SESSION_KEY; NODU_API_URL }`
  - `webAuth(): WebAuth` (instância única; `redirectUri: ${APP_URL}/api/auth/callback`, `postLogoutRedirectUri: APP_URL`, `resource: 'urn:presencia:api-nodu'`, `scope: 'api'`, `redisStore(redis, { prefix: 'web-nodu:', encryptionKey: SESSION_KEY })`, Redis com `maxRetriesPerRequest: 1, commandTimeout: 3000`)
  - `sessionCookieName(): string` = `(https ? '__Host-' : '') + AUTH_CLIENT_ID + '-session'`
  - `LOGIN_PATH = '/api/auth/login'`, `HOME_PATH = '/inicio'`, `SESSION_ENDED_PATH = '/sessao-expirada'`, `ACCESS_DENIED_PATH = '/acesso-negado'`, `ACCESS_ERROR_PATH = '/erro-de-acesso'`, `REQUEST_PATH_HEADER = 'x-nodu-path'`, `loginPath(returnTo?: string): string`, `accessErrorPath(motivo: 'login' | 'indisponivel' | 'saida'): string`, `isSafeInternalPath(path: string): boolean` (começa com `/`, não com `//` nem `/\`)

- [x] **Step 1:** testes que falham: `serverEnv` recusa `APP_URL` ausente com mensagem `APP_URL` e sem vazar valores; `isSafeInternalPath` aceita `/inicio?x=1` e recusa `//exemplo.com`, `/\exemplo.com`, `https://exemplo.com`; `sessionCookieName` com e sem HTTPS.
- [x] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** `npm test` → PASS.
- [x] **Step 5:** `git commit -m "feat(autenticacao): ambiente do servidor e instância do login central"`

### Task 11: Rotas de login e retorno, saída e páginas de acesso

**Files:**
- Create: `src/app/api/auth/login/route.ts`, `src/app/api/auth/callback/route.ts`, `src/actions/session.ts`
- Create: `src/app/(auth)/acesso-negado/page.tsx`, `src/app/(auth)/erro-de-acesso/page.tsx`, `src/app/sessao-expirada/page.tsx`
- Test: `route.test.ts` ao lado de cada rota, `src/actions/session.test.ts`, `page.test.tsx` das três páginas

**Interfaces:**
- Consumes: `webAuth`, paths (Task 10).
- Produces: `GET /api/auth/login?returnTo=` (redireciona ao auth e grava o cookie da transação); `GET /api/auth/callback` (grava os cookies e vai para `returnTo` seguro ou `/inicio`); `logoutAction(): Promise<void>` (grava o cookie devolvido e redireciona à `url`; falha → `/erro-de-acesso?motivo=saida`).

Textos (convenções, seção 11):
- Acesso negado (RF-006): título `Seu acesso ainda não foi liberado`, texto `Fale com o proprietário.`, link `Entrar com outra conta` → `LOGIN_PATH`.
- Erro de acesso: `login` → `Não foi possível entrar` / `O pedido de acesso expirou ou já foi usado.`; `indisponivel` → `A NODU está indisponível` / `Tente entrar novamente em instantes.`; `saida` → `Não foi possível sair` / `Sua sessão continua aberta. Tente sair de novo em instantes.`
- Sessão expirada: `Sua sessão terminou` / `Entre de novo para continuar.`, link para `loginPath(returnTo)`.

- [x] **Step 1:** testes que falham, com `webAuth` mockado (`vi.mock('@/lib/auth/web-auth')`):

```ts
it('RF-001: login redireciona ao auth e grava o cookie da transação', ...);
it('falha ao iniciar o login leva a /erro-de-acesso?motivo=indisponivel', ...);
it('retorno com LOGIN_INVALID leva a motivo=login; ACCESS_DENIED leva a /acesso-negado', ...);
it('retorno sem returnTo seguro vai para /inicio', ...);
it('RF-002: sair grava o cookie de saída e vai ao logout do auth', ...);
it('erro-de-acesso com motivo desconhecido mostra o texto de login inválido', ...);
```

- [x] **Step 2:** → FAIL. **Step 3:** implementar (links com classes semânticas `bg-primary text-primary-foreground rounded-md`; sem componente de botão até o `@usepresencia/ui`). **Step 4:** → PASS; `npm run lint` sem cor fora do tema.
- [x] **Step 5:** `git commit -m "feat(autenticacao): login, retorno e saída pelo login central"`

### Task 12: Cliente da API e sessão exigida

**Files:**
- Create: `src/lib/auth/current-session.ts`, `src/lib/auth/session.ts`, `src/lib/api/client.ts`, `src/lib/api/errors.ts`, `src/lib/api/schemas/me.ts`
- Test: `src/lib/api/client.test.ts`, `src/lib/auth/session.test.ts`, `src/lib/api/schemas/me.test.ts`

**Interfaces:**
- Consumes: `webAuth`, `serverEnv`, paths (Task 10); contrato `MeResponse` (Task 8).
- Produces:
  - `readSessionId(): Promise<string | undefined>`; `accessToken(): Promise<string>` (`SESSION_ENDED` → redirect `sessionEnded`; outros erros → `ApiError(503, 'AUTH_UNAVAILABLE', 'O login está indisponível no momento. Tente novamente.')`)
  - `class ApiError extends Error { status; code; fieldErrors }`
  - `apiFetch<S extends z.ZodType>(path: string, schema: S, init?: { method?; body? }): Promise<z.infer<S>>` (Bearer no servidor; 401 → `/sessao-expirada`; resposta fora do schema → `ApiError(502, 'INVALID_RESPONSE', ...)`)
  - `meSchema` (espelho de `MeResponse`), `type Me`
  - `requireSession = cache(async (): Promise<Me> => ...)`: 403 `ACCESS_NOT_GRANTED` → `redirect('/acesso-negado')`

- [x] **Step 1:** testes que falham, com `fetch` e `accessToken` mockados: envia `Authorization: Bearer t` para `${NODU_API_URL}/me`; 401 redireciona; 403 `ACCESS_NOT_GRANTED` redireciona a `/acesso-negado`; payload com papel desconhecido vira `ApiError` 502; perfil sem papéis é aceito (`panels` todos `null`).
- [x] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** → PASS.
- [x] **Step 5:** `git commit -m "feat(autenticacao): cliente da API no servidor e sessão exigida"`

### Task 13: Proxy e área logada provisória

**Files:**
- Create: `src/proxy.ts`, `src/app/(app)/layout.tsx`, `src/app/(app)/inicio/page.tsx`
- Modify: `src/app/page.tsx` (redireciona para `/inicio`)
- Test: `src/proxy.test.ts`, `src/app/(app)/inicio/page.test.tsx`

**Interfaces:**
- Consumes: `sessionCookieName`, paths (Task 10); `requireSession` (Task 12); `logoutAction` (Task 11).
- Produces: proxy público para `/api/auth`, `/api/health`, `/sessao-expirada`, `/erro-de-acesso`, `/acesso-negado`, `/c/` (portal, ADR 0002), `/robots.txt`, `/icon.svg`, `/favicon.ico`, `/brand/`; demais rotas sem o cookie de sessão → redirect para `loginPath(caminho + query)` só quando `isSafeInternalPath`; sempre grava `REQUEST_PATH_HEADER`. A página `/inicio` é provisória até o plano 4: mostra `Olá, {nome}`, os painéis liberados e, sem nenhum painel, o estado vazio `Seu acesso está ativo, mas ainda não há painéis liberados. Fale com o proprietário.`, com o botão `Sair` (form com `logoutAction`).

- [x] **Step 1:** testes que falham:

```ts
it('RF-005: rota interna sem sessão vai para o login levando o caminho', () => { /* /operacional?x=1 → /api/auth/login?returnTo=%2Foperacional%3Fx%3D1 */ });
it('portal /c/abc e rotas públicas passam sem sessão', ...);
it('caminho que começa com // não vira returnTo', () => { /* //exemplo.com → /api/auth/login sem returnTo */ });
it('com o cookie de sessão a página segue', ...);
it('início sem painéis mostra o estado vazio', ...);
```

- [x] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** `npm test && npm run build` → PASS (build com `SKIP_ENV_VALIDATION=1`; nenhuma variável é lida no build).
- [x] **Step 5:** `git commit -m "feat(autenticacao): proxy de sessão e início provisório"`

### Task 14: Conferência de ponta a ponta

- [ ] **Step 1:** com P1, P2 e P3 feitos: api (`docker compose up -d db && npm run prisma:deploy && INITIAL_OWNER_EMAILS=<seu e-mail> npm run start:dev`) e web (`.env.local` preenchido, `npm run dev`).
- [ ] **Step 2:** abrir `http://localhost:3000/operacional`: deve ir ao auth, voltar para `/operacional` (404 por enquanto, rota ainda não existe) e `/inicio` deve mostrar o nome e os três painéis com acesso completo.
- [ ] **Step 3:** entrar com outra conta fora da lista: `/inicio` mostra o estado vazio. No banco, `UPDATE profiles SET active = false` para essa conta: a próxima página vai para `/acesso-negado`.
- [ ] **Step 4:** `Sair` encerra a sessão e volta ao endereço do web; `/inicio` volta a pedir login.
- [ ] **Step 5:** `git push origin milestone/01-fundacao` e CI verde; marcar nas issues `api-nodu#1`, `api-nodu#2` e `web-nodu#1` as tasks concluídas (T-01 a T-19 e T-21), deixando T-03 (rotas `/api/cron` e `/api/v1` não existem no web) e T-04 (segunda etapa, no login central) comentadas como atendidas pela ADR 0006, e T-18 e T-20 abertas com o motivo.
