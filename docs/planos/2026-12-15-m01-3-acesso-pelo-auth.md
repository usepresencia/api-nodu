# M01.3 — Acesso da NODU pelo auth — plano de implementação (fase 2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a NODU deixa de criar contas e gravar membros: convida pelo auth, recebe os vínculos por webhook e guarda só o que é dela (cargos, telas ocultas, perfil, auditoria).

**Architecture:** o web-nodu (BFF, que tem o segredo do client) chama a API de gestão do auth com `Basic web-nodu:<segredo>` e o access token da pessoa em `X-Actor-Token`. A api-nodu recebe os eventos de acesso por webhook assinado e mantém `profiles` como cópia local de quem entra, mais os detalhes da NODU. A api-nodu perde o Firebase.

**Tech Stack:** api-nodu (NestJS 12, Prisma 7, zod 4, Vitest 4); web-nodu (Next.js 16, React 19, Server Actions, Vitest).

**Spec:** `auth/api-auth-presencia/docs/superpowers/specs/2026-12-14-convites-e-acesso-central-design.md`, seção "A NODU nesta etapa (fase 2)". Depende do plano da fase 1 (`2026-12-15-acesso-central-e-convites.md`, no api-auth-presencia) concluído: API de gestão, aceite, webhook e catálogo da NODU com `accessSource: auth`.

## Global Constraints

- Branch `milestone/01-fundacao` nas duas repos; nada vai para a `main`.
- Papéis e nomes na tela: `owner` Proprietário, `sales` Comercial, `strategy` Estratégico, `performance` Tráfego pago. O papel enviado ao auth é sempre o principal da lista, pela prioridade `owner` > `strategy` > `sales` > `performance` (`productRole`).
- Rotas do auth: `GET /access/workspaces/:w/products/nodu/members`, `POST /access/workspaces/:w/products/nodu/invitations` `{ email, name, role }`, `POST /access/invitations/:id/resend`, `DELETE /access/invitations/:id`, `PATCH /access/workspaces/:w/products/nodu/members/:identityId` `{ role?, status? }` (`status`: `active` | `disabled`).
- Webhook: `POST /api/v1/access-events`, cabeçalho `X-Presencia-Signature: t=<unix>,v1=<hex hmac-sha256(segredo, "<t>.<corpo>")>`, tolerância de 5 minutos no `t`, comparação em tempo constante; corpo `{ id, type, occurredAt, productId, workspaceId, identityId, firebaseUid, email, name, role, status }`; tipos `access.invited`, `access.granted`, `access.changed`, `access.revoked`.
- O workspace da NODU é `NODU_WORKSPACE_ID`; eventos de outro produto ou workspace são ignorados com 204.
- Mensagens de "procure alguém" usam "Fale com o responsável pelo acesso."
- Camadas da api §3.2: apresentação importa só aplicação e domínio; aplicação não importa infraestrutura nem `@/config`; status HTTP só em `presentation/errors/status-for-code.ts`.

## Review Focus

1. Webhook repetido, fora de ordem ou com assinatura antiga: aplica uma vez, não regride um estado mais novo, recusa `t` fora da janela (Task 1).
2. Pessoa que aceita o convite e entra antes de o webhook chegar: o login cria o perfil pelas claims e o webhook depois não duplica (Task 2).
3. Proprietário salvando acessos quando o auth recusa (último proprietário, próprio papel): nada muda na NODU e a mensagem do auth aparece (Task 4).
4. Auth fora do ar ao convidar ou salvar: mensagem de indisponível, nenhuma gravação parcial na NODU (Task 4).
5. Convite pendente cancelado na tela: some da lista e o link deixa de funcionar (Task 4).

---

### Task 1: Receber os eventos de acesso (api-nodu)

**Files:**
- Create: `src/domain/access/access-event.ts`, `src/application/access/apply-access-event.service.ts`, `src/presentation/access-events/{access-events.controller.ts,webhook-signature.ts,access-events.module.ts}`
- Modify: `prisma/schema.prisma` + migration `20261215120000_access_events` (tabela `access_events_applied`: `event_id` PK, `occurred_at`, `applied_at`), `src/config/env.schema.ts` (`ACCESS_WEBHOOK_SECRET`, mínimo 32 caracteres), `.env.example`
- Test: `src/application/access/apply-access-event.service.spec.ts`, `src/presentation/access-events/webhook-signature.spec.ts`, `test/e2e/access-events.e2e-spec.ts`

**Interfaces:**
- Produces: `ApplyAccessEventService.apply(event: AccessEvent): Promise<'applied' | 'duplicate' | 'stale' | 'ignored'>`.
  - `access.granted`: cria o perfil se não há um com `authSub = identityId` (nome, e-mail, `firebaseUid`, `roles = [role]`, ativo); se há, reativa e alinha o papel principal.
  - `access.changed`: `status` → `active`; se `productRole(roles) !== role`, `roles = [role]`.
  - `access.revoked`: `active = false`.
  - `access.invited`: `ignored`.
  - Evento com `occurredAt` anterior ao último aplicado para o mesmo perfil é `stale`; id já visto é `duplicate`. Tudo na unidade de trabalho, com auditoria (origem `system`, autor nulo).

- [ ] **Step 1: Testes que falham:**
  - `assinatura válida passa; corpo alterado, segredo errado ou t a mais de 5 minutos são recusados com 401`.
  - `granted cria o perfil com o papel principal e audita insert`; `granted repetido é duplicate e não audita`.
  - `changed com role diferente do principal troca a lista por [role]`; `changed igual ao principal mantém cargos extras`.
  - `revoked desativa`; `evento mais antigo que o último aplicado é stale`.
  - `evento de outro workspace ou produto responde 204 sem gravar`.
- [ ] **Step 2:** `npm test -- access` e `npm run test:e2e -- access-events` → FAIL.
- [ ] **Step 3:** Implementar; o controller lê o corpo cru para conferir a assinatura antes do parse (rota fora do guard de autenticação).
- [ ] **Step 4:** Mesmos comandos → PASS; `npm run lint && npm run typecheck && npm run knip`.
- [ ] **Step 5:** Commit `feat: receber os eventos de acesso do auth`.

### Task 2: Login sem criar conta nem gravar membro (api-nodu)

**Files:**
- Modify: `src/application/profiles/provision-profile.service.ts`, `src/application/users/commit-profile-change.ts`, `src/app.module.ts`, `src/config/env.schema.ts`
- Delete: `src/infrastructure/firebase/*`, `src/domain/auth/identity-accounts.gateway.ts`, `src/domain/workspaces/product-membership.gateway.ts`, `src/application/profiles/initial-owners*.ts`, `src/application/users/register-user.service*.ts`
- Test: `src/application/profiles/provision-profile.service.spec.ts`, e2e de autenticação

**Interfaces:**
- Consumes: claims `noduMemberships = [{ companyId, role }]` do access token.
- Produces: `ProvisionProfileService.provision(identity)`: acha o perfil por `authSub`; se não existe e as claims têm vínculo com `NODU_WORKSPACE_ID`, cria com `roles = [role]` (é a corrida com o webhook); sem vínculo nas claims → `ACCESS_NOT_GRANTED` (403). Sai: criação por e-mail pendente, `relink`, `EMAIL_NOT_VERIFIED`, `INITIAL_OWNER_EMAILS`, `FIREBASE_*`, `NODU_WORKSPACE_NAME` e a dependência `firebase-admin`.

- [ ] **Step 1: Testes que falham:**
  - `primeiro login com vínculo nas claims cria o perfil com o papel das claims`.
  - `login sem vínculo da NODU nas claims responde 403 ACCESS_NOT_GRANTED`.
  - `webhook granted depois do login não cria segundo perfil` (e2e: login, depois evento com o mesmo identityId).
- [ ] **Step 2:** `npm test && npm run test:e2e` → FAIL nos novos.
- [ ] **Step 3:** Implementar e apagar o que sai; ADR 0010 ganha a seção "Substituída pelo acesso central (ADR 0002 do auth)" e o `requisitos.md` atualiza RF-007, RF-008 e RN-008 (convite pelo auth; perfil nasce do evento ou do primeiro login com vínculo).
- [ ] **Step 4:** `npm run lint && npm run typecheck && npm run knip && npm test && npm run test:e2e` → verde (os e2e não precisam mais dos emuladores do Firebase).
- [ ] **Step 5:** Commit `refactor: a NODU deixa de criar contas e gravar membros`.

### Task 3: Rotas de usuários sem cadastro (api-nodu)

**Files:**
- Modify: `src/presentation/users/users.controller.ts`, `users.schemas.ts`, `src/application/users/{update-user-access,archive-user,restore-user}.service.ts`
- Test: specs desses serviços e `test/e2e/users.e2e-spec.ts`

**Interfaces:**
- Produces: `POST /users` sai (404). `PATCH /users/:id` `{ roles, active, hiddenScreens }`, `POST /users/:id/archive` e `/restore` continuam (o web chama depois do auth aceitar). `GET /users` devolve também `identityId` (= `authSub`) para o web montar a chamada ao auth; `pending` sai da resposta.

- [ ] **Step 1: Testes que falham:** `POST /users responde 404`; `GET /users traz identityId e não traz pending`.
- [ ] **Step 2:** `npm run test:e2e -- users` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Suíte completa verde.
- [ ] **Step 5:** Commit `refactor: usuários da NODU sem cadastro direto`.

### Task 4: Tela de usuários com convites do auth (web-nodu)

**Files:**
- Create: `src/lib/auth/access-management.ts` (server-only), `src/lib/api/schemas/access.ts`
- Modify: `src/actions/users.ts`, `src/app/(app)/config/usuarios/page.tsx`, `_components/{new-user-form,users-table,access-form}.tsx`, `src/app/(app)/config/usuarios/arquivadas/*`
- Delete: `src/app/(auth)/confirmar-email/*` e o desvio para ela no callback/sessão
- Test: testes ao lado de cada arquivo

**Interfaces:**
- Produces: `accessManagement(token: string)` com `listMembers()`, `invite({ email, name, role })`, `resend(id)`, `cancel(id)`, `changeMember(identityId, { role?, status? })`; usa `AUTH_ISSUER`, `AUTH_CLIENT_ID`, `AUTH_CLIENT_SECRET` e `NODU_WORKSPACE_ID`; erros viram o mesmo formato de `apiSend` (`{ ok: false, code, message, fieldErrors? }`).
- Ações:
  - `inviteUserAction`: valida nome, e-mail e cargos; manda ao auth o papel principal; não grava na NODU (o perfil nasce do evento).
  - `updateUserAccessAction`: primeiro `changeMember(identityId, { role: productRole(roles), status })`; só se o auth aceitar, `PATCH /users/:id`.
  - `archiveUserAction`/`restoreUserAction`: `changeMember(..., { status: 'disabled' | 'active' })` e depois a rota da NODU.
  - `resendInvitationAction(id)` e `cancelInvitationAction(id)`.
  Todas com `requireRoles('owner')` e `isUuid` nos ids.
- Tela: a lista mostra pessoas (da NODU) e, abaixo, "Convites pendentes" (do auth) com e-mail, cargo, validade ("expira em N dias" ou "expirado") e os botões Reenviar e Cancelar.

- [ ] **Step 1: Testes que falham:**
  - `convidar chama o auth com o papel principal e mostra "Convite enviado."`.
  - `salvar acessos com recusa do auth (LAST_OWNER) mostra a mensagem do auth e não chama a api-nodu`.
  - `auth indisponível ao convidar mostra "Não foi possível falar com o login central. Tente de novo."` e mantém os campos.
  - `cancelar convite remove da lista`; `reenviar antes de 60 s mostra a mensagem do auth`.
  - `formulários continuam enviando por POST sem JavaScript` (teste de envio progressivo existente).
  - `/confirmar-email não existe mais` e `callback não desvia para ela`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm run lint && npm run typecheck && npm run knip && npm run format:check && npm test` (duas vezes) → verde.
- [ ] **Step 5:** Commit `feat: convidar e administrar acessos pelo login central`.

### Task 5: Conferência de ponta a ponta local

- [ ] **Step 1:** Subir emuladores, auth (API e web) da fase 1, api-nodu e web-nodu; catálogo da NODU com webhook para `http://localhost:3333/api/v1/access-events` e o mesmo segredo em `ACCESS_WEBHOOK_SECRET`.
- [ ] **Step 2:** `access-grant.mjs` cria o primeiro proprietário; aceite pelo `/convites`; entrar na NODU mostra os três painéis e a tela de usuários.
- [ ] **Step 3:** Convidar `nova@nodu.test` como Comercial; aceitar; o perfil aparece pela chegada do evento; a pessoa vê só o painel Comercial.
- [ ] **Step 4:** Desativar; novo login vai para `/acesso-negado` e a NODU some de `/produtos`; tentar tirar o próprio Proprietário mostra a recusa; `/config/registro` mostra as mudanças e os acessos.
- [ ] **Step 5:** `git push origin milestone/01-fundacao` nas duas repos com CI verde; comentar nas issues da M01.
