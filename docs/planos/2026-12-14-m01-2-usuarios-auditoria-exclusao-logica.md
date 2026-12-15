# M01, plano 2: administração de usuários, auditoria e exclusão lógica (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** o Proprietário cadastra, edita, arquiva e restaura as pessoas da equipe; toda mudança de perfil e todo login ficam registrados, e a tela "Registro do sistema" mostra as alterações e os acessos em português.

**Architecture:** a api-nodu ganha os casos de uso de usuários e uma unidade de trabalho (porta no domínio, Prisma na infraestrutura) que grava a mudança e a linha de auditoria na mesma transação. `audit_log` e `access_log` são tabelas só de inserção, garantidas no banco. A conta da pessoa é criada no Firebase do login central no pré-cadastro, e a pessoa vira membro da NODU no Firestore na hora. O web-nodu ganha as telas `/config/usuarios` e `/config/registro`, com escritas por Server Actions e o registro do login no callback.

**Tech Stack:** NestJS 12, Prisma 7 (PostgreSQL), zod 4, Vitest 4, `firebase-admin`, Next.js 16.5 (App Router), React 19.2, `class-variance-authority`.

**Spec:** issues da M01 `api-nodu#3` e `web-nodu#2` (usuários e acessos), `api-nodu#6` e `web-nodu#5` (auditoria), `api-nodu#7` (exclusão lógica); requisitos em [`docs/requisitos.md`](../requisitos.md) (RF-008, RF-009, RF-010, RF-022, RF-023, RF-025, RF-026, RF-061, RN-006, RN-007, RN-034 a RN-038, RNF-014); convenções em `nodu/codigo/convencoes.md` (seções 3, 4, 8, 9, 10, 11 e 12); levantamento em [`docs/legado/plataforma.md`](../legado/plataforma.md); casos de teste do legado em `lib/registro/traduzir.test.js` (só leitura, `gh api repos/luizantoniotrx/erp-presencia/contents/lib/registro/traduzir.test.js`).

**Base:** plano 1 concluído (ver "Desvios na execução" no plano 1). Branch `milestone/01-fundacao` das duas repos.

## Decisões deste plano (viram as ADRs 0010 e 0011 na Task 8)

- **Cadastro (RF-008, decisão pendente no registro mestre):** pré-cadastro por e-mail. O Proprietário informa nome, e-mail e papéis; a api-nodu cria o perfil sem `authSub` e garante a conta no Firebase da Presencia (`getUserByEmail`, senão `createUser({ email, displayName, emailVerified: true })`, sem senha). A pessoa define a senha em "Esqueci minha senha" do login central, o que prova a posse do e-mail; no primeiro login, o vínculo por e-mail verificado (ADR 0007) liga o `sub`. Como o `firebaseUid` já existe, a pessoa vira membro da NODU no Firestore no cadastro e a NODU aparece em `/produtos` desde o primeiro login. **Revisar com o dono antes de executar a Task 4.**
- **Auditoria (RF-022):** interceptor de domínio, não gatilho nem extensão Prisma. Toda escrita de agregado auditado passa por `IUnitOfWork.run(...)`, que grava a mudança e a `AuditEntry` na mesma transação. Hoje a única entidade da NODU é `profiles`; as próximas entram pelo mesmo caminho. A entidade é registrada pelo nome da tabela (`profiles`), como no legado, para a tradução e a carga da M11.
- **Imutabilidade (RN-034, T-45):** `audit_log` e `access_log` só recebem `INSERT`. O repositório não expõe alteração, e uma função de gatilho no banco recusa `UPDATE` e `DELETE` nas duas tabelas (o gatilho só bloqueia; não captura auditoria).
- **Exclusão lógica (RN-038):** arquivar preenche `archivedAt`; nenhum repositório chama `delete`/`deleteMany` (teste de arquitetura). Restaurar limpa `archivedAt` (RF-061).
- **Exigência de papel:** novo `@RequireRoles(...roles)` na API (403 `FORBIDDEN`); no web, `requireRoles(...roles)` responde com a página 404 para quem não tem o papel.
- **Tradução do registro (RF-025, RN-035):** no web (`lib/_utils/audit-sentence.ts`), com os casos do legado (RNF-014). A API devolve as linhas cruas.
- **Registro de acesso (RF-026):** o callback do web chama `POST /api/v1/accesses` com o IP (primeiro de `x-forwarded-for`) e o `user-agent`. Essa chamada também provisiona o perfil e substitui o `GET /me` do callback: 403 `ACCESS_NOT_GRANTED` leva a `/acesso-negado`, qualquer outra falha é ignorada (RN-036). Cidade, região e país ficam nulos: o Traefik da VPS não envia cabeçalhos de localização.

**Fora deste plano:**
- Clientes liberados (parte de RF-009, RN-005): entram com o agregado de cliente na M03.
- Registro por cliente e aberturas do portal (RF-024 e a parte de portal de RF-026): entram com clientes e portal.
- MFA obrigatório para Proprietário (T-26, RN-011): o login central faz o MFA, mas a NODU só pode exigi-lo se o token disser que houve segundo fator. Depende de decisão no login central.
- Tela `/config` com as seções (RF-015): plano 4 (shell). Até lá, o início mostra links para as duas telas.

## Global Constraints

- Branch: `milestone/01-fundacao`, nas duas repos. Sem worktree e sem branch por issue.
- Commits: `npm run commit`, só a linha de título, `tipo(escopo): descrição`, escopo em português (`usuarios`, `auditoria`, `acessos`, `arquivamento`), até 100 caracteres. Sem corpo, rodapé ou `Co-Authored-By`.
- Todo arquivo de código começa com bloco JSDoc com `@module <nome-do-arquivo-sem-extensão>` e `@author presencia.com.br`; exportados com JSDoc de uma linha.
- Identificadores em inglês; textos de interface, mensagens, descrições de teste e comentários em português. Sem travessões (— ou –).
- Teste que cobre uma regra cita o requisito: `it('RN-007: ...')`.
- API: camadas da seção 3.2 (o `architecture.spec.ts` falha se a apresentação importar a infraestrutura ou a aplicação importar `@/config`); um caso de uso por arquivo; repositório por interface injetado por token; status HTTP só em `presentation/errors/status-for-code.ts`.
- Web: o navegador nunca recebe token; respostas da API validadas com zod; escritas só por Server Action; botões e campos pelos componentes de `lib/_components/ui` (seção 8).
- Mensagens (seção 11): 500 responde `Não foi possível concluir esta operação.`; 403 `Você não tem acesso a esta funcionalidade.`
- Antes de cada commit passam: API `npm run lint && npm run typecheck && npm test && npm run knip && npm run format:check`; web `npm run lint && npm run typecheck && npm test && npm run knip && npm run format:check`.
- e2e da API com o emulador do auth já aberto e o banco `nodu_e2e`: `DATABASE_URL=postgresql://nodu:nodu@localhost:5432/nodu_e2e?schema=public FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 GCLOUD_PROJECT=demo-nodu npx vitest run --config ./vitest.config.e2e.ts` (o `npm run test:e2e` faz o mesmo quando os emuladores não estão abertos).

## Review Focus

1. **Proprietário único se rebaixando por outra rota:** o Proprietário não pode tirar o próprio `owner`, se desativar nem se arquivar (RN-007), nem pela edição nem pelo arquivamento; responde 409 `CONFLICT` sem gravar nada nem auditar (testes nas Tasks 5 e 6).
2. **Cadastro com e-mail de perfil arquivado:** recusa com 409 e a mensagem `Já existe um perfil com este e-mail. Fale com o proprietário.`, sem criar conta no Firebase (teste na Task 4).
3. **Falha do Firestore ou do Firebase no meio da edição:** a mudança e a auditoria são gravadas; a falha do membro fica no log e não desfaz a edição (como no plano 1). Falha ao criar a conta no Firebase não deixa perfil órfão: a conta é garantida antes da transação (teste na Task 4).
4. **Acesso repetido:** dois logins do mesmo aparelho e IP em 30 minutos geram uma linha; IP ausente ou malformado grava `ipPrefix` nulo sem erro (testes na Task 7).
5. **Linha de auditoria só com ruído:** update em que só mudaram `updatedAt`, `authSub` ou `firebaseUid` não aparece na tela (teste na Task 13).

---

## Parte A: api-nodu

### Task 1: Banco: pré-cadastro, auditoria e acessos

**Files:**
- Modify: `prisma/schema.prisma`, `src/domain/profiles/profile.entity.ts`, `src/infrastructure/persistence/profile.prisma.mapper.ts`
- Create: `prisma/migrations/<timestamp>_usuarios_auditoria_acessos/migration.sql` (gerada pelo `prisma migrate dev --create-only` e completada com a função de gatilho)
- Test: `src/domain/profiles/profile.entity.spec.ts`, `src/infrastructure/persistence/profile.prisma.mapper.spec.ts`, `test/e2e/append-only.e2e-spec.ts`

**Interfaces:**
- Produces:
  - `Profile.authSub: string | null` (coluna `auth_sub` nula, ainda única).
  - `Profile.preRegister(input: { id: string; email: string; name: string; roles: Role[]; firebaseUid: string; now: Date }): Profile` (sem `authSub`, ativo, não arquivado).
  - `profile.updateAccess(input: { roles: Role[]; active: boolean; hiddenScreens: Screen[] }, now: Date): void`, `profile.archive(now: Date): void`, `profile.restore(now: Date): void`.
  - Modelos `AuditLog` (`audit_log`: `id BigInt @default(autoincrement())`, `actorId String? @db.Uuid` (`actor_id`), `origin AuditOrigin`, `entity String`, `entityId String @db.Uuid` (`entity_id`), `action AuditAction`, `before Json?`, `after Json?`, `createdAt` (`created_at`), índice em `created_at`) e `AccessLog` (`access_log`: `id String @id @db.Uuid`, `occurredAt` (`occurred_at`), `kind AccessKind`, `who AccessWho`, `profileId String? @db.Uuid` (`profile_id`, FK `profiles` RESTRICT), `city`, `region`, `country` (nulos), `device String`, `ipPrefix String?` (`ip_prefix`), índice em `occurred_at`).
  - Enums: `AuditOrigin { user client_link cron integration }`, `AuditAction { insert update }`, `AccessKind { login portal }`, `AccessWho { team client }`.

- [ ] **Step 1:** testes que falham:

```ts
it('RF-008: pré-cadastro nasce ativo, com os papéis e sem sub do login', () => {
    const p = Profile.preRegister({ id: 'p1', email: 'ana@x.com', name: 'Ana', roles: ['sales'], firebaseUid: 'fb-1', now });
    expect(p.toProps()).toMatchObject({ authSub: null, firebaseUid: 'fb-1', roles: ['sales'], active: true, archivedAt: null });
});
it('RF-009: troca papéis, ativo e telas ocultas', ...);
it('RF-061: arquivar preenche archivedAt e restaurar limpa', ...);
it('RN-034: o banco recusa UPDATE e DELETE em audit_log e access_log', async () => {
    await prisma.$executeRaw`INSERT INTO audit_log (origin, entity, entity_id, action) VALUES ('user', 'profiles', ${id}::uuid, 'insert')`;
    await expect(prisma.$executeRaw`UPDATE audit_log SET entity = 'x'`).rejects.toThrow(/somente inserção/);
    await expect(prisma.$executeRaw`DELETE FROM audit_log`).rejects.toThrow(/somente inserção/);
});
```

- [ ] **Step 2:** → FAIL. **Step 3:** schema, migração com `CREATE FUNCTION refuse_change() ... RAISE EXCEPTION 'Tabela somente inserção: %', TG_TABLE_NAME` e gatilhos `BEFORE UPDATE OR DELETE` nas duas tabelas; entidade e mapper. Nos e2e, a limpeza passa a ser uma função de apoio `resetDatabase(prisma)` em `test/e2e/support/database.ts`: `TRUNCATE access_log, audit_log, profiles` numa só instrução (o gatilho de linha não dispara em `TRUNCATE`, e a FK `RESTRICT` de `access_log` impede o `deleteMany` de perfis com acessos). **Step 4:** unitários e e2e → PASS.
- [ ] **Step 5:** `git commit -m "feat(usuarios): pré-cadastro e tabelas de auditoria e acessos"`

### Task 2: Unidade de trabalho e auditoria das mudanças de perfil

**Files:**
- Create: `src/domain/audit/audit-entry.ts`, `src/domain/repositories/audit-log.repository.interface.ts`, `src/domain/repositories/unit-of-work.interface.ts`
- Create: `src/infrastructure/persistence/audit-log.prisma.repository.ts`, `src/infrastructure/persistence/prisma-unit-of-work.ts`
- Modify: `src/infrastructure/persistence/profile.prisma.repository.ts` (recebe `Prisma.TransactionClient | PrismaService`), `persistence.module.ts`, `src/application/profiles/provision-profile.service.ts`, `rename-own-profile.service.ts`, `test/support/` (unidade de trabalho em memória), `src/architecture.spec.ts`
- Test: `src/domain/audit/audit-entry.spec.ts`, specs dos dois casos de uso, `test/e2e/profile-audit.e2e-spec.ts`

**Interfaces:**
- Produces:
  - `type AuditOrigin = 'user' | 'client_link' | 'cron' | 'integration'`, `type AuditAction = 'insert' | 'update'`
  - `type AuditEntry = { actorId: string | null; origin: AuditOrigin; entity: string; entityId: string; action: AuditAction; before: Record<string, unknown> | null; after: Record<string, unknown> }`
  - `auditOf(input: { actorId: string | null; origin: AuditOrigin; entity: string; entityId: string; before: Record<string, unknown> | null; after: Record<string, unknown> }): AuditEntry` (`action` = `insert` sem `before`; datas viram texto ISO)
  - `IAuditLogRepository { append(entry: AuditEntry): Promise<void>; latest(limit: number): Promise<AuditRecord[]> }`, com `AuditRecord = AuditEntry & { id: string; createdAt: Date }` e token `AUDIT_LOG_REPOSITORY`
  - `IUnitOfWork { run<T>(work: (repos: { profiles: IProfileRepository; audit: IAuditLogRepository }) => Promise<T>): Promise<T> }`, token `UNIT_OF_WORK` (Prisma: `$transaction` interativa)
  - Perfil: `profile.persistedProps(): ProfileProps | null` (estado lido do banco, nulo para o perfil novo), para montar o `before`.

- [ ] **Step 1:** testes que falham:

```ts
it('RF-022: criar o perfil no primeiro acesso grava insert em profiles com a própria pessoa como autor', ...);
it('RF-022: renomear grava update com antes e depois', async () => {
    // after.name === 'Ana Souza', before.name === 'Ana', actorId === o próprio perfil, origin 'user'
});
it('RF-022: mudança e auditoria entram na mesma transação', async () => {
    // e2e: audit.append falha (repositório falso que lança) → o nome não muda no banco
});
it('RN-038: nenhum repositório apaga registros', () => {
    expect(forbiddenCalls('infrastructure', ['.delete(', '.deleteMany('])).toEqual([]);
});
```

- [ ] **Step 2:** → FAIL. **Step 3:** implementar; o vínculo por e-mail e o `attachFirebaseUid` também auditam (`update`). A gravação do membro no Firestore continua fora da transação, depois dela. **Step 4:** → PASS (unitários e e2e).
- [ ] **Step 5:** `git commit -m "feat(auditoria): gravar a auditoria das mudanças de perfil na mesma transação"`

### Task 3: Exigência de papel nas rotas

**Files:**
- Create: `src/presentation/auth/require-roles.decorator.ts`
- Modify: `src/presentation/auth/panel-access.guard.ts`
- Test: `src/presentation/auth/panel-access.guard.spec.ts`

**Interfaces:**
- Produces: `@RequireRoles(...roles: Role[])`, chave `REQUIRED_ROLES_KEY`. Passa quem tem pelo menos um dos papéis; senão `DomainError(FORBIDDEN, 'Você não tem acesso a esta funcionalidade.')`.

- [ ] **Step 1:** testes que falham: `it('RF-023: acessos liberados para proprietário e strategy')` (strategy passa com `RequireRoles('owner', 'strategy')`), `it('sales recebe 403 FORBIDDEN')`, `it('rota sem exigência passa')`.
- [ ] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** → PASS.
- [ ] **Step 5:** `git commit -m "feat(permissoes): exigir papel nas rotas"`

### Task 4: Listar e pré-cadastrar pessoas

**Files:**
- Create: `src/domain/auth/identity-accounts.gateway.ts`, `src/infrastructure/firebase/firebase-identity-accounts.ts`
- Create: `src/application/users/list-users.service.ts`, `src/application/users/register-user.service.ts`
- Modify: `src/domain/repositories/profile.repository.interface.ts` (`list(filter: { archived: boolean }): Promise<Profile[]>`, ordem por nome), `profile.prisma.repository.ts`, `firebase.module.ts`
- Test: specs dos dois casos de uso; `test/e2e/identity-accounts.e2e-spec.ts` (emulador de Auth)

**Interfaces:**
- Consumes: `IUnitOfWork`, `auditOf` (Task 2); `Profile.preRegister` (Task 1); `IProductMembership`, `productRole` (plano 1).
- Produces:
  - `IIdentityAccounts { ensureAccount(email: string, name: string): Promise<{ uid: string }> }`, token `IDENTITY_ACCOUNTS`
  - `ListUsersService.execute(filter: { archived: boolean }): Promise<{ users: Profile[]; activeCount: number }>` (RF-010; `activeCount` conta os não arquivados e ativos)
  - `RegisterUserService.execute(actorId: string, input: { name: string; email: string; roles: Role[] }): Promise<Profile>` (nome por `parseProfileName`; e-mail em minúsculas; papéis sem repetidos)

- [ ] **Step 1:** testes que falham:

```ts
it('RF-010: lista os não arquivados por nome e conta os ativos', ...);
it('RF-008: cadastra com a conta do Firebase, audita como insert e grava o membro', async () => {
    // accounts.ensureAccount chamado com ('ana@x.com', 'Ana'); membership.sync('fb-1', 'sales'); audit insert com actorId do proprietário
});
it('RF-008: e-mail já usado, mesmo arquivado, responde CONFLICT sem criar conta', async () => {
    // rejects { code: 'CONFLICT', message: 'Já existe um perfil com este e-mail. Fale com o proprietário.' }; ensureAccount não chamado
});
it('RN-006: nome com 1 caractere responde PROFILE_NAME_INVALID', ...);
it('ensureAccount devolve a conta existente ou cria uma com o e-mail verificado e sem senha', ...); // e2e no emulador
```

- [ ] **Step 2:** → FAIL. **Step 3:** implementar; `ensureAccount` roda antes da transação, e a falha dele responde 503 `SERVICE_UNAVAILABLE` com `Não foi possível concluir esta operação.` **Step 4:** → PASS.
- [ ] **Step 5:** `git commit -m "feat(usuarios): listar e pré-cadastrar pessoas da equipe"`

### Task 5: Editar acessos, arquivar e restaurar

**Files:**
- Create: `src/domain/access/self-protection.policy.ts`, `src/application/users/update-user-access.service.ts`, `src/application/users/archive-user.service.ts`, `src/application/users/restore-user.service.ts`
- Test: um spec por arquivo

**Interfaces:**
- Consumes: `IUnitOfWork`, `auditOf` (Task 2); `profile.updateAccess`, `archive`, `restore` (Task 1); `IProductMembership`, `productRole`.
- Produces:
  - `assertNotSelfLockout(actorId: string, target: Profile, next: { roles: Role[]; active: boolean; archived: boolean }): void` (RN-007: `DomainError(CONFLICT, 'Você não pode tirar o seu próprio acesso de proprietário.')`)
  - `UpdateUserAccessService.execute(actorId: string, userId: string, input: { roles: Role[]; active: boolean; hiddenScreens: Screen[] }): Promise<Profile>`
  - `ArchiveUserService.execute(actorId: string, userId: string): Promise<Profile>`, `RestoreUserService.execute(actorId: string, userId: string): Promise<Profile>`
  - Perfil inexistente → `DomainError(NOT_FOUND, 'Pessoa não encontrada.')`. Depois de gravar, sincroniza o membro (`productRole(roles, isBlocked())`) quando há `firebaseUid`.

- [ ] **Step 1:** testes que falham:

```ts
it('RF-009: troca papéis, ativo e telas ocultas e audita o antes e o depois', ...);
it('RN-007: o proprietário não tira o próprio proprietário', ...);
it('RN-007: o proprietário não se desativa nem se arquiva', ...);
it('RN-007: recusa sem gravar nem auditar', ...);
it('desativar tira a pessoa da lista de membros da NODU', async () => { /* membership.sync(uid, null) */ });
it('RF-061: restaurar devolve a pessoa à lista e regrava o membro', ...);
it('perfil inexistente responde NOT_FOUND', ...);
```

- [ ] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** → PASS.
- [ ] **Step 5:** `git commit -m "feat(usuarios): editar acessos, arquivar e restaurar pessoas"`

### Task 6: Rotas de usuários

**Files:**
- Create: `src/presentation/users/users.controller.ts`, `users.schemas.ts`, `users.mapper.ts`, `users.module.ts`
- Modify: `src/app.module.ts`
- Test: `src/presentation/users/users.mapper.spec.ts`, `test/e2e/users.e2e-spec.ts`

**Interfaces:**
- Consumes: casos de uso das Tasks 4 e 5; `@RequireRoles('owner')` (Task 3).
- Produces (todas só para proprietário):
  - `GET /api/v1/users?archived=true|false` → `{ users: UserResponse[]; activeCount: number }`
  - `POST /api/v1/users` `{ name, email, roles }` → 201 `UserResponse`
  - `PATCH /api/v1/users/:id` `{ roles, active, hiddenScreens }` → `UserResponse`
  - `POST /api/v1/users/:id/archive` e `/restore` → `UserResponse`
  - `UserResponse = { id: string; email: string; name: string; roles: Role[]; active: boolean; archivedAt: string | null; hiddenScreens: Screen[]; pending: boolean }` (`pending` = ainda não entrou, sem `authSub`)
  - Schemas zod estritos: e-mail `z.email()`, papéis e telas pelos enums do domínio, `:id` UUID.

- [ ] **Step 1:** testes que falham (e2e):

```ts
it('RF-008: owner cadastra e a pessoa aparece pendente na lista', ...);
it('RF-010: sales recebe 403 FORBIDDEN em GET /users', ...);
it('RN-007: PATCH tirando o próprio proprietário responde 409 CONFLICT', ...);
it('RF-061: arquivar some da lista; restaurar volta', ...);
it('campo desconhecido no corpo responde 400 VALIDATION_ERROR', ...);
```

- [ ] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** → PASS.
- [ ] **Step 5:** `git commit -m "feat(usuarios): rotas de administração de usuários"`

### Task 7: Registro de acessos e leitura do registro

**Files:**
- Create: `src/domain/access-log/access-environment.ts`, `src/domain/repositories/access-log.repository.interface.ts`, `src/infrastructure/persistence/access-log.prisma.repository.ts`
- Create: `src/application/audit/record-login.service.ts`, `list-changes.service.ts`, `list-accesses.service.ts`
- Create: `src/presentation/audit/audit.controller.ts`, `accesses.controller.ts`, `audit.schemas.ts`, `audit.mapper.ts`, `audit.module.ts`
- Test: specs ao lado; `test/e2e/audit.e2e-spec.ts`

**Interfaces:**
- Produces:
  - `describeDevice(userAgent: string): string` e `truncateIp(ip: string): string | null` (RN-037; mesma lógica de `lib/registro/ambiente.js` do legado)
  - `IAccessLogRepository { recordUnlessRecent(entry: AccessEntry, since: Date): Promise<boolean>; latest(limit: number): Promise<AccessRecord[]> }`, com `AccessEntry = { kind: 'login' | 'portal'; who: 'team' | 'client'; profileId: string | null; device: string; ipPrefix: string | null; city: null; region: null; country: null }`
  - `RecordLoginService.execute(profileId: string, input: { ip?: string; userAgent?: string }): Promise<void>` (RN-036: 30 minutos; erro só vai para o log)
  - `POST /api/v1/accesses` `{ ip?: string (até 64), userAgent?: string (até 512) }` → 204, qualquer perfil logado
  - `GET /api/v1/audit/changes` (owner) → 80 mais recentes `{ id, createdAt, actor: { id, name } | null, origin, entity, entityId, action, before, after }`
  - `GET /api/v1/audit/accesses` (owner e strategy) → 80 mais recentes `{ id, occurredAt, kind, who, profile: { id, name } | null, city, region, country, device, ipPrefix }`

- [ ] **Step 1:** testes que falham, com os casos do legado (RNF-014):

```ts
it('RN-037: celular iPhone no Safari', () => {
    expect(describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit Version/17.0 Mobile Safari/604.1')).toBe('Celular · Safari · iPhone/iPad');
});
it('RN-037: computador Windows no Chrome', () => {
    expect(describeDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit Chrome/120.0 Safari/537.36')).toBe('Computador · Chrome · Windows');
});
it('RN-037: trunca o IP', () => {
    expect(truncateIp('177.10.20.30')).toBe('177.10.20.x');
    expect(truncateIp('2804:14c:5b80:1234::1')).toBe('2804:14c:5b80::x');
    expect(truncateIp('')).toBeNull();
});
it('RN-036: dois logins iguais em 30 minutos gravam uma linha', ...);
it('RN-036: falha ao gravar não muda a resposta 204', ...);
it('RF-023: alterações só para proprietário; acessos para proprietário e strategy', ...); // e2e
it('RF-023: devolve no máximo 80 itens, do mais recente ao mais antigo', ...);
```

- [ ] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** → PASS.
- [ ] **Step 5:** `git commit -m "feat(auditoria): registrar logins e ler o registro do sistema"`

### Task 8: ADRs, requisitos e README

**Files:**
- Create: `docs/adr/0010-pre-cadastro-por-email-com-conta-no-firebase.md`, `docs/adr/0011-auditoria-por-unidade-de-trabalho.md`
- Modify: `docs/requisitos.md` (RF-008 sem "decisão pendente"; RF-022, RF-026 e RN-034 com a solução e o que ficou para depois), `README.md` (rotas de usuários e de registro)

- [ ] **Step 1:** escrever as ADRs com Contexto, Decisão, Consequências e Status, a partir de "Decisões deste plano".
- [ ] **Step 2:** `npx prettier --check docs README.md` → OK.
- [ ] **Step 3:** `git commit -m "docs(adr): pré-cadastro por e-mail e auditoria por unidade de trabalho"`

---

## Parte B: web-nodu

### Task 9: Componentes de formulário e escrita na API

**Files:**
- Create: `src/lib/_components/ui/input.tsx`, `checkbox.tsx`, `label.tsx` (no padrão do `Button`, a partir dos do `web-kontal`)
- Modify: `src/lib/api/client.ts` (`apiSend`), `src/lib/api/errors.ts` (`fieldErrors`)
- Create: `src/lib/api/schemas/users.ts`, `src/lib/api/schemas/audit.ts`, `src/lib/auth/require-roles.ts`
- Test: ao lado de cada arquivo

**Interfaces:**
- Produces:
  - `apiSend<S extends z.ZodType>(path: string, schema: S, init: { method: 'POST' | 'PATCH'; body?: unknown }): Promise<z.infer<S>>` (corpo JSON; 204 aceito com `z.undefined()`; mesmas regras de 401 e erro do `apiFetch`)
  - `ApiError.fieldErrors: Record<string, string[]>` lido de `errors` da resposta
  - `userSchema`, `usersSchema` (`{ users, activeCount }`), `changesSchema`, `accessesSchema`, espelhando as respostas das Tasks 6 e 7
  - `requireRoles(...roles: Role[]): Promise<Me>` (`notFound()` sem o papel)

- [ ] **Step 1:** testes que falham: `it('envia corpo JSON nas escritas')`, `it('erro da API vira ApiError com erros por campo')`, `it('requireRoles responde 404 para quem não tem o papel')`, `it('Checkbox marcado envia o valor no formulário')`.
- [ ] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** → PASS.
- [ ] **Step 5:** `git commit -m "feat(interface): campos de formulário e escrita na api-nodu"`

### Task 10: Tela de usuários: lista e cadastro

**Files:**
- Create: `src/app/(app)/config/usuarios/page.tsx`, `_components/users-table.tsx`, `_components/new-user-form.tsx`, `_utils/role-labels.ts`
- Create: `src/actions/users.ts` (`registerUserAction`)
- Modify: `src/app/(app)/inicio/page.tsx` (links "Usuários e acessos" para proprietário e "Registro do sistema" para proprietário e strategy)
- Test: `page.test.tsx`, `new-user-form.test.tsx`, `src/actions/users.test.ts`

**Interfaces:**
- Consumes: `apiFetch`, `apiSend`, `usersSchema`, `requireRoles('owner')`, `Button`, `Input`, `Checkbox`, `Label` (Task 9).
- Produces: `type UserActionState = { ok: true } | { ok: false; message: string; fieldErrors?: Record<string, string[]> }`; `registerUserAction(prev: UserActionState | null, form: FormData): Promise<UserActionState>` (`revalidatePath('/config/usuarios')`).

Textos (seção 11):
- Título `Usuários e acessos`; contador `{n} pessoas ativas`; legenda dos papéis: `Proprietário`, `Comercial`, `Estratégia`, `Performance`.
- Pendente: selo `Aguardando primeiro acesso`.
- Cadastro: campos `Nome`, `E-mail`, `Papéis`; botão `Cadastrar`; sucesso `Pessoa cadastrada. Peça para ela entrar pelo login da Presencia e usar "Esqueci minha senha" no primeiro acesso.`

- [ ] **Step 1:** testes que falham: `it('RF-010: lista por nome com o total de ativas e a legenda')`, `it('RF-008: cadastro válido chama a API e mostra a orientação de primeiro acesso')`, `it('erro de campo aparece junto do campo')`, `it('sales não vê a tela (404)')`.
- [ ] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** → PASS.
- [ ] **Step 5:** `git commit -m "feat(usuarios): tela de usuários com lista e cadastro"`

### Task 11: Tela de usuários: editar, arquivar e restaurar

**Files:**
- Create: `src/app/(app)/config/usuarios/[id]/page.tsx`, `_components/access-form.tsx`, `src/app/(app)/config/usuarios/arquivadas/page.tsx`
- Modify: `src/actions/users.ts` (`updateUserAccessAction`, `archiveUserAction`, `restoreUserAction`)
- Test: `access-form.test.tsx`, páginas, actions

**Interfaces:**
- Consumes: Task 10; rotas da Task 6.
- Textos: título `Acessos de {nome}`; grupos `Papéis`, `Situação` (`Ativa`), `Telas ocultas` (`Comercial`, `Operacional`, `Tráfego pago`, `Financeiro`, `Dashboards`); botões `Salvar`, `Arquivar pessoa`, `Restaurar`; confirmação de arquivar `Arquivar {nome}? Ela deixa de entrar na NODU e sai da lista.`; a mensagem 409 da API aparece no topo do formulário.

- [ ] **Step 1:** testes que falham: `it('RF-009: salva papéis, situação e telas ocultas')`, `it('RN-007: mostra a recusa da API ao tirar o próprio proprietário')`, `it('RF-061: arquivadas lista quem foi arquivado e restaura')`.
- [ ] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** → PASS.
- [ ] **Step 5:** `git commit -m "feat(usuarios): editar acessos, arquivar e restaurar pessoas"`

### Task 12: Registro do login no callback

**Files:**
- Modify: `src/app/api/auth/callback/route.ts` (troca o `GET /me` por `POST /accesses`), `route.test.ts`

**Interfaces:**
- Consumes: `requestApi` passa a aceitar `{ method, body }`; `POST /api/v1/accesses` (Task 7).

- [ ] **Step 1:** testes que falham:

```ts
it('RF-026: registra o login com o IP de x-forwarded-for e o user-agent', ...);
it('RN-036: falha no registro não muda o destino', ...);
it('acesso não liberado continua levando a /acesso-negado, com ou sem caminho pedido', ...);
```

- [ ] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** → PASS.
- [ ] **Step 5:** `git commit -m "feat(acessos): registrar o login da equipe no retorno do login central"`

### Task 13: Tela "Registro do sistema"

**Files:**
- Create: `src/app/(app)/config/registro/page.tsx`, `_components/changes-list.tsx`, `_components/accesses-list.tsx`, `src/lib/_utils/audit-sentence.ts`
- Test: `audit-sentence.test.ts`, `page.test.tsx`

**Interfaces:**
- Produces: `auditSentence(change: Change): { sentence: string; detail: string } | null` e `changedFields(before, after): { field: string; from: string; to: string; technical: boolean }[]`, com a lógica de `lib/registro/traduzir.js` do legado: objetos por entidade (`profiles` → `um usuário`), ações `criou`/`alterou`, ruído (RN-035) com os nomes da NODU (`updatedAt`, `createdAt`, `authSub`, `firebaseUid`), rótulos (`name` → `nome`, `roles` → `papéis`, `active` → `ativo`, `archivedAt` → `arquivamento`, `hiddenScreens` → `telas ocultas`, `email` → `e-mail`), valores `vazio`, `alterado` (objeto ou lista), `preenchido` (data) ou texto até 60 caracteres, até 3 campos.
- Textos: título `Registro do sistema`; abas `Acessos` e `Alterações` (a segunda só para proprietário); linha de acesso `{nome} entrou · {aparelho} · {ipPrefix}`; vazio `Nada registrado ainda.`

- [ ] **Step 1:** testes que falham, com os casos do legado adaptados (RNF-014):

```ts
it('RN-035: ignora mudança que é só ruído técnico', () => {
    expect(auditSentence({ entity: 'profiles', action: 'update', before: { updatedAt: 'a', id: 1 }, after: { updatedAt: 'b', id: 1 } })).toBeNull();
});
it('RF-025: conta a mudança em português com o nome', () => {
    expect(auditSentence({ entity: 'profiles', action: 'update', before: { name: 'Ana', active: true }, after: { name: 'Ana', active: false } }))
        .toEqual({ sentence: 'alterou um usuário “Ana”', detail: 'ativo: true → false' });
});
it('RF-025: criação mostra o nome', ...);
it('RF-023: strategy vê só a aba de acessos', ...);
```

- [ ] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** → PASS.
- [ ] **Step 5:** `git commit -m "feat(auditoria): tela de registro do sistema"`

### Task 14: Conferência de ponta a ponta

- [ ] **Step 1:** subir o ambiente local (auth com emuladores, api-nodu, web-nodu; ver o README das duas repos) e entrar como `owner@nodu.test`.
- [ ] **Step 2:** em `/config/usuarios`, cadastrar `nova@nodu.test` com `Comercial`: aparece `Aguardando primeiro acesso`; a conta existe no emulador de Auth e o membro em `workspaces/{NODU_WORKSPACE_ID}/products/nodu/members/{uid}`.
- [ ] **Step 3:** definir a senha de `nova@nodu.test` pelo "Esqueci minha senha" do auth local (o e-mail fica no emulador), entrar, abrir a NODU por `/produtos` e conferir o início com o painel Comercial.
- [ ] **Step 4:** como owner, desativar a pessoa: o próximo acesso dela vai a `/acesso-negado` e a NODU some de `/produtos`. Tentar tirar o próprio proprietário: aparece a recusa.
- [ ] **Step 5:** `/config/registro`: a aba `Alterações` mostra o cadastro e a desativação em português; a aba `Acessos` mostra os logins com aparelho e IP truncado.
- [ ] **Step 6:** `git push origin milestone/01-fundacao` nas duas repos com CI verde; marcar nas issues `api-nodu#3`, `#6`, `#7`, `web-nodu#2`, `#5` as tasks feitas (T-22 a T-25, T-43, T-45, T-46 em parte, T-47 em parte, T-48 a T-50) e comentar o que ficou para depois (clientes liberados, registro por cliente, portal, MFA).
