# M01.6: configurações editáveis e calendário útil (plano de implementação)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** o Proprietário de cada empresa edita, com versões e restauração, a marca, o checklist, o expediente, os produtos, os feriados municipais e as regras de prazo em `/config`; a API ganha a biblioteca única de dias e horas úteis e o selo de prazo.

**Architecture:** domínio puro em `api-nodu/src/domain/{calendar,settings,products,holidays,deadline-rules,versions}`; casos de uso por assunto gravam valor, versão e auditoria na mesma transação (`IUnitOfWork`), com conferência otimista da versão. O web-nodu monta `/config` com layout de abas (segmento da rota) e lateral de subpartes (`?secao=`), no formato do `/meu-perfil` do Kontal, com escritas por Server Actions.

**Tech Stack:** `api-nodu` (NestJS 12, Prisma 7, zod 4, Vitest + e2e no banco `nodu_e2e`); `web-nodu` (Next.js 16, React 19, Tailwind 4, Vitest + Testing Library). Sem dependência nova: fuso por `Intl.DateTimeFormat`.

**Spec:** `api-nodu/docs/superpowers/specs/2026-12-17-m01-6-configuracoes-calendario-design.md`.

## Global Constraints

- Tudo por empresa: nenhum caso de uso recebe a empresa do corpo, da URL ou de cabeçalho; só de `@CurrentWorkspace()`. Registro de outra empresa responde `NOT_FOUND`.
- Grava só `owner`; lê qualquer pessoa com acesso à empresa. O registro das chaves aceita outros papéis por chave (nenhuma chave deste bloco usa).
- Toda gravação aceita: valor + nova versão em `config_versions` + `audit_log`, numa transação. Corpo de gravação leva `version` (a lida); diferente da atual → `CONFLICT` com a mensagem "Alguém alterou isto enquanto você editava. Recarregue para ver a versão atual.".
- Versão 0 = padrão, nunca gravada. Restaurar N grava a versão seguinte com `restored_from = N`; restaurar 0 numa chave de `config` apaga a linha (volta a seguir o padrão calculado) e ainda assim grava a versão com `value` nulo e `restored_from = 0`.
- Fuso de toda regra de data: `America/Sao_Paulo`, independente do `TZ` do processo.
- Chaves de config: `brand` `{ agency: 2..60, contact: 0..60 }` (padrão `agency` = `tenantName` do token, `contact` = `''`); `publication_checklist` `{ id, name }[]` com 1+ itens (padrão: 7 itens do legado 0022); `business_hours` `{ start: 'HH:MM', end: 'HH:MM' }`, início < fim (padrão 08:00 a 18:00).
- Produtos: códigos, nomes, métodos, tipos e ordem do legado 0012; semente com `priceCents` nulo e `active` true; nunca apagado.
- Dinheiro sempre em centavos inteiros, sem pontuação, no banco (`price_cents integer`), na API (`priceCents: number | null`, inteiro de 0 a 99.999.999.999) e nas Server Actions. A conversão só acontece na borda da tela, por duas funções do web-nodu em `src/lib/_utils/money.ts`: `toCents` (texto digitado → centavos) e `toReal` (centavos → texto em reais).
- Feriados nacionais calculados (9 fixos + Sexta-feira Santa = Páscoa − 2 + Corpus Christi = Páscoa + 60); sem Carnaval.
- Catálogo de eventos de prazo: `handoff_new` "Passagem nova sem atendimento" (regra inicial 2 horas úteis, `strategy`), `campaign_stalled` "Campanha parada" (1 hora útil, `performance`).
- Fonte do legado (só leitura): `gh api repos/luizantoniotrx/erp-presencia/contents/<caminho> -H "Accept: application/vnd.github.raw"`.
- Branch `milestone/01-fundacao` nos dois repositórios; push só nela. Nada vai para `develop` nem `main`.
- Commits só com a linha de título (`feat(config): ...`), sem corpo e sem trailer de coautoria. Sem travessões em textos.
- Verificação antes de cada commit: api-nodu `npm run lint && npm run typecheck && npm run knip && npm test && npm run test:e2e`; web-nodu `npm run lint && npm run typecheck && npm run knip && npm run format:check && npm test`. PATH: `export PATH=~/.nvm/versions/node/v25.9.0/bin:$PATH`.
- Convenções (`codigo/convencoes.md`): um arquivo por caso de uso, Repository + Mapper, JSDoc de uma linha com `@author presencia.com.br`, sem comentário de porquê, sem código morto (knip), cor só por token de tema, ícones lucide.

## Review Focus

1. Restaurar ou ler o histórico de um assunto de outra empresa (id de regra de prazo de B usado na sessão de A): `NOT_FOUND`, nada gravado (Tasks 6 e 10).
2. Checklist com linhas em branco, espaços, acentos e dois nomes que viram o mesmo código ("Domínio" e "dominio"): linhas vazias ignoradas, colisão recusada como "Item repetido" (Task 4).
3. "Hoje" entre 00:00 e 03:00 UTC: ainda é o dia anterior em São Paulo, com o processo em `TZ=UTC` (Task 1).
4. Preço digitado no formato brasileiro ("1.234,56", "R$ 997", "0,5", "") na tela: vira 123456, 99700, 50 centavos e nulo; "-5" e "1,234" mostram erro no campo (Task 15).
5. Duas abas editando a mesma chave, ou editar depois de restaurar em outra aba: a segunda gravação recebe o aviso de conflito, sem sobrescrever (Tasks 6 e 14).

---

## Parte 1: api-nodu

### Task 1: horário de São Paulo e feriados nacionais

**Files:**
- Create: `src/domain/calendar/sao-paulo-time.ts`, `src/domain/calendar/national-holidays.ts`
- Test: `src/domain/calendar/sao-paulo-time.spec.ts`, `src/domain/calendar/national-holidays.spec.ts`

**Interfaces:**
- Produces: `type LocalDate = string` (`YYYY-MM-DD`); `type LocalDateTime = { date: LocalDate; minutes: number }` (minutos desde 00:00); `toSaoPaulo(instant: Date): LocalDateTime`; `fromSaoPaulo(local: LocalDateTime): Date`; `addCalendarDays(date: LocalDate, days: number): LocalDate`; `weekday(date: LocalDate): number` (0 = domingo); `type Holiday = { date: LocalDate; name: string }`; `nationalHolidays(year: number): Holiday[]` (em ordem de data); `easterSunday(year: number): LocalDate`.

- [ ] **Step 1: Testes que falham:**
  - `toSaoPaulo(new Date('2026-03-10T02:30:00Z'))` → `{ date: '2026-03-09', minutes: 23 * 60 + 30 }`; `fromSaoPaulo({ date: '2026-03-09', minutes: 1410 })` devolve o mesmo instante.
  - `addCalendarDays('2026-12-31', 1)` → `'2027-01-01'`; `weekday('2026-12-17')` → `4`.
  - `easterSunday`: 2026 `'2026-04-05'`, 2027 `'2027-03-28'`, 2028 `'2028-04-16'`, 2029 `'2029-04-01'`, 2030 `'2030-04-21'`.
  - `nationalHolidays(2026)` e `(2027)` iguais, data e nome, às 11 linhas de cada ano da semente `supabase/migrations/0002_feriados_nacionais.sql` do legado (copiar a lista para o teste).
  - `nationalHolidays(2028)` contém `{ date: '2028-04-14', name: 'Sexta-feira Santa' }` e `{ date: '2028-06-15', name: 'Corpus Christi' }`, e nenhum nome com "Carnaval".
- [ ] **Step 2:** `npm test -- calendar` → FAIL (módulos inexistentes).
- [ ] **Step 3:** Implementar. Conversão por `Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', hourCycle: 'h23', ... }).formatToParts`; `fromSaoPaulo` acha o deslocamento do fuso para aquele instante (sem supor −03:00 fixo). Páscoa pelo algoritmo gregoriano anônimo. Aritmética de `LocalDate` em UTC (`Date.UTC`), nunca no fuso do processo.
- [ ] **Step 4:** `TZ=UTC npm test -- calendar && TZ=Asia/Tokyo npm test -- calendar` → PASS.
- [ ] **Step 5:** Commit `feat(calendario): horário de São Paulo e feriados nacionais calculados`.

### Task 2: dias e horas úteis

**Files:**
- Create: `src/domain/calendar/business-calendar.ts`
- Test: `src/domain/calendar/business-calendar.spec.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces: `type BusinessHours = { start: string; end: string }` (`HH:MM`); `class BusinessCalendar { constructor(holidays: Iterable<LocalDate>, hours: BusinessHours); today(now: Date): LocalDate; isBusinessDay(date: LocalDate): boolean; nextBusinessDay(instant: Date): Date; addBusinessDays(instant: Date, days: number): Date; addBusinessHours(instant: Date, hours: number): Date; businessDaysBetween(from: LocalDate, to: LocalDate): number; mondayOfWeek(date: LocalDate): LocalDate }`.

- [ ] **Step 1: Testes que falham:** portar todos os casos de `lib/dias-uteis.test.js` do legado (ler pelo `gh api`), trocando os nomes para os métodos acima e o horário fixo por `{ start: '08:00', end: '18:00' }`. Acrescentar:
  - `sexta 17h + 2 h úteis = segunda 9h` e `sexta 15h + 24 h úteis = segunda 15h` (RN-016), com datas reais de dezembro de 2026.
  - `addBusinessDays(x, 0)` num sábado → a segunda seguinte, no mesmo horário (RN-015).
  - feriado da empresa (`'2026-12-24'`) pula como nacional.
  - expediente `{ start: '09:00', end: '17:00' }`: quinta 16h + 2 h úteis = sexta 10h.
  - `today(new Date('2026-12-18T02:00:00Z'))` → `'2026-12-17'`; `mondayOfWeek('2026-12-20')` (domingo) → `'2026-12-14'`.
- [ ] **Step 2:** `npm test -- business-calendar` → FAIL.
- [ ] **Step 3:** Implementar seguindo `lib/dias-uteis.js` do legado (mesmas regras, sobre `LocalDateTime`). O construtor recusa expediente com início ≥ fim (`RangeError`).
- [ ] **Step 4:** `TZ=UTC npm test -- business-calendar && TZ=America/New_York npm test -- business-calendar` → PASS.
- [ ] **Step 5:** Commit `feat(calendario): biblioteca única de dias e horas úteis`.

### Task 3: selo de prazo

**Files:**
- Create: `src/domain/calendar/deadline-badge.ts`
- Test: `src/domain/calendar/deadline-badge.spec.ts`

**Interfaces:**
- Produces: `type StepStatus = 'a_fazer' | 'em_andamento' | 'aguardando_cliente' | 'feito' | 'bloqueado'`; `type DeadlineBadge = { id: 'concluido' | 'atrasado' | 'hoje' | 'no_prazo' | 'pausado' | 'sem_prazo'; label: string }`; `deadlineBadge(step: { dueOn: LocalDate | null; status: StepStatus }, today: LocalDate): DeadlineBadge`.

- [ ] **Step 1: Testes que falham:** portar os casos de `lib/prazos.test.js` que cobrem `seloDoPrazo` (o `resumoDaJornada` não entra). Rótulos exatos de `SELOS` em `lib/prazos.js`: Concluído, Atrasado, Vence hoje, No prazo, "Aguardando o cliente (prazo pausado)", Sem prazo. Os seis casos da RN-017 têm um teste cada.
- [ ] **Step 2:** `npm test -- deadline-badge` → FAIL.
- [ ] **Step 3:** Implementar (sem classe de cor: a cor é da tela).
- [ ] **Step 4:** `npm test -- deadline-badge` → PASS.
- [ ] **Step 5:** Commit `feat(calendario): selo de prazo`.

### Task 4: registro das chaves, checklist e marca

**Files:**
- Create: `src/domain/settings/setting-key.ts`, `src/domain/settings/publication-checklist.ts`, `src/domain/settings/brand.ts`, `src/domain/settings/settings.errors.ts`
- Modify: `src/domain/errors/error-codes.ts` (`SETTING_INVALID`)
- Test: `.spec.ts` ao lado de cada arquivo

**Interfaces:**
- Consumes: `Role` (`domain/access/role.ts`), `BusinessHours` (Task 2).
- Produces:
  - `SETTING_KEYS = ['brand', 'publication_checklist', 'business_hours'] as const`; `type SettingKey`; `type SettingValues = { brand: Brand; publication_checklist: ChecklistItem[]; business_hours: BusinessHours }`.
  - `type SettingContext = { workspaceName: string }`; `SETTINGS: { [K in SettingKey]: { schema: z.ZodType<SettingValues[K]>; defaultValue(ctx: SettingContext): SettingValues[K]; writers: readonly Role[] } }` (todos com `writers: ['owner']`).
  - `parseSettingKey(raw: string): SettingKey | null`.
  - `type ChecklistItem = { id: string; name: string }`; `parseChecklist(text: string): ChecklistItem[]` (lança `settingInvalid(message)`); `checklistAsText(items: readonly ChecklistItem[]): string`; `assertStableCodes(previous: readonly ChecklistItem[], next: readonly ChecklistItem[]): void`.
  - `type Brand = { agency: string; contact: string }`; `defaultBrand(workspaceName: string): Brand`.
  - `settingInvalid(message: string): DomainError` (código `SETTING_INVALID`, status 422 em `status-for-code.ts`).

- [ ] **Step 1: Testes que falham:**
  - `parseChecklist`: casos de `lib/config/checklist.js` do legado, com as mensagens exatas (`Linha inválida: "<linha>".`, `Item repetido: "<nome>".`, `Deixe ao menos um item no checklist.`); `"Domínio\ndominio"` → `Item repetido: "dominio".`; `"  \n SSL ativo \n"` → `[{ id: 'ssl_ativo', name: 'SSL ativo' }]`; código com 50 caracteres corta em 40.
  - `assertStableCodes`: anterior `[{ id: 'ssl', name: 'SSL ativo' }]`, novo `[{ id: 'cadeado', name: 'SSL ativo' }]` → lança `SETTING_INVALID` com `O código de "SSL ativo" não pode mudar.`; remover ou acrescentar itens passa.
  - `SETTINGS.brand.schema` recusa `agency` com 1 ou 61 caracteres e `contact` com 61; `defaultValue({ workspaceName: 'Clínica Aurora' })` → `{ agency: 'Clínica Aurora', contact: '' }`.
  - `SETTINGS.business_hours.schema` recusa `'18:00'..'08:00'`, `'8:00'` e `'24:00'`.
  - `SETTINGS.publication_checklist.defaultValue(...)` tem os 7 códigos de `0022_avulsos.sql` na ordem: dominio, ssl, whatsapp, servicos, formulario, pixel, velocidade (com os nomes de lá).
  - `parseSettingKey('meta_semana')` → `null`.
- [ ] **Step 2:** `npm test -- settings` → FAIL.
- [ ] **Step 3:** Implementar. Mensagens zod em pt-BR (o projeto já configura o locale).
- [ ] **Step 4:** `npm test -- settings` → PASS.
- [ ] **Step 5:** Commit `feat(config): registro das chaves, checklist e marca no domínio`.

### Task 5: tabelas, sementes e repositórios

**Files:**
- Modify: `prisma/schema.prisma`, `src/domain/repositories/unit-of-work.interface.ts`, `src/infrastructure/persistence/prisma-unit-of-work.ts`, `src/infrastructure/persistence/persistence.module.ts`, `test/e2e/support/database.ts` (limpar as tabelas novas)
- Create: `prisma/migrations/20261220120000_configuracoes_calendario/migration.sql`; `src/domain/products/product.ts`, `src/domain/products/product-catalog.ts`; `src/domain/holidays/company-holiday.ts`; `src/domain/deadline-rules/deadline-rule.ts`, `src/domain/deadline-rules/deadline-events.ts`; `src/domain/versions/version.ts`; portas `src/domain/repositories/{setting,product,holiday,deadline-rule,version}.repository.interface.ts`; `src/infrastructure/persistence/{setting,product,holiday,deadline-rule,version}.prisma.repository.ts` (+ mappers)
- Test: `test/e2e/settings-repositories.e2e-spec.ts`; specs de domínio de `product-catalog.ts` e `deadline-events.ts`

**Interfaces:**
- Produces (tabelas, todas com `id uuid` PK porque `audit_log.entity_id` é uuid, e `workspace_id uuid`):
  - `config` (`key`, `value jsonb`, `version int`, `updated_at`, `updated_by uuid`; único `workspace_id, key`).
  - `config_versions` (`subject text`, `version int`, `value jsonb null`, `restored_from int null`, `created_by uuid`, `created_at`; único `workspace_id, subject, version`; índice `workspace_id, subject, version desc`).
  - `products` (`code`, `name`, `method` enum `pulso|prova|avulso`, `kind` enum `one_time|monthly`, `price_cents integer null` (no Prisma `BigInt` se passar de 2³¹; usar `bigint` no banco) com `CHECK (price_cents >= 0)`, `active`, `sort_order`, `version`; único `workspace_id, code`).
  - `holidays` (`date date`, `name`, `archived_at null`, `created_at`; índice único parcial `workspace_id, date WHERE archived_at IS NULL`).
  - `deadline_rules` (`name`, `event`, `offset int CHECK (offset > 0)`, `unit` enum `business_hours|business_days|calendar_days`, `role Role`, `active`, `version`, `archived_at null`, `created_at`).
  - A migração semeia, para cada `workspace_id` distinto de `profiles`, os 9 produtos e as 2 regras iniciais.
- Produces (domínio): `PRODUCT_CATALOG: readonly { code; name; method; kind; sortOrder }[]` (os 9 de `0012_clientes_passagem.sql`: visao Visão pulso mensal 10 ... prova_criacao Criação do produto prova único 90); `DEADLINE_EVENTS: readonly { code: 'handoff_new' | 'campaign_stalled'; label: string; units: readonly DeadlineUnit[]; initialRule: { name; offset; unit; role } }[]`; `type VersionRecord = { version: number; value: unknown | null; restoredFrom: number | null; createdBy: string; createdAt: Date }`.
- Produces (portas, todas com `workspaceId` como primeiro parâmetro): `ISettingRepository.find(ws, key)` / `.upsert(ws, row)` / `.delete(ws, key)`; `IVersionRepository.latest(ws, subject): number` / `.append(ws, subject, record)` / `.list(ws, subject)`; `IProductRepository.list` / `.findByCode` / `.save` / `.seedDefaults(ws)`; `IHolidayRepository.list(ws, { from, to, archived })` / `.findById` / `.findByDate` / `.insert` / `.save`; `IDeadlineRuleRepository.list(ws, { archived })` / `.findById` / `.insert` / `.save` / `.seedDefaults(ws)` (só semeia se a empresa não tem nenhuma regra, arquivada ou não). `TransactionalRepositories` ganha `settings`, `versions`, `products`, `holidays`, `deadlineRules`.

- [ ] **Step 1: Testes que falham** (e2e de repositório, banco `nodu_e2e`):
  - `seedDefaults` de produtos duas vezes → 9 linhas, preço nulo, ativas.
  - `seedDefaults` de regras numa empresa que arquivou as suas → não recria.
  - dois feriados ativos na mesma data e empresa → violação; um arquivado e um ativo na mesma data → aceito.
  - `price_cents` −1 gravado direto → violação do `CHECK`.
  - leituras de cada repositório com o `workspaceId` de outra empresa → vazio ou `null`.
  - `versions.latest` sem linhas → `0`.
- [ ] **Step 2:** `npm run test:e2e -- settings-repositories` → FAIL.
- [ ] **Step 3:** Escrever o schema e a migração (`npx prisma migrate dev --create-only --name configuracoes_calendario`, conferir e completar o SQL das sementes e do índice parcial), os repositórios e mappers, e ligar tudo na unidade de trabalho.
- [ ] **Step 4:** `npm run test:e2e -- settings-repositories` → PASS; `npm run lint && npm run typecheck && npm run knip && npm test`.
- [ ] **Step 5:** `npx prisma migrate deploy` no banco de dev. Commit `feat(config): tabelas de configurações, versões, produtos, feriados e regras de prazo`.

### Task 6: gravação versionada e histórico

**Files:**
- Create: `src/application/versions/versioned-subject.ts`, `src/application/versions/commit-versioned-change.ts`, `src/application/versions/list-versions.service.ts`, `src/application/versions/restore-version.service.ts`, `src/domain/versions/version.errors.ts`, `src/presentation/versions/{versions.controller,versions.schemas,versions.mapper,versions.module}.ts`
- Modify: `src/app.module.ts`
- Test: specs dos serviços; `test/e2e/versions.e2e-spec.ts` (criado aqui, completado nas Tasks 7, 8 e 10)

**Interfaces:**
- Consumes: Task 5.
- Produces:
  - `type Subject = { kind: 'config'; key: SettingKey } | { kind: 'product'; code: string } | { kind: 'deadline_rule'; id: string }`; `parseSubject(raw: string): Subject | null` (`config:brand`, `product:visao`, `deadline_rule:<uuid v4>`); `subjectKey(subject: Subject): string`.
  - `interface VersionedResource { writers: readonly Role[]; current(repos, ws, subject): Promise<{ version: number; value: unknown } | null>; defaultValue(ws, subject, ctx: SettingContext): unknown; write(repos, ws, subject, value: unknown | null, actorId: string): Promise<AuditEntry> }`, registrado por `kind` num mapa `VERSIONED_RESOURCES` preenchido pelas Tasks 7, 8 e 10.
  - `commitVersionedChange(deps: { unitOfWork; clock }, input: { workspaceId; actorId; subject: Subject; expectedVersion: number; value: unknown | null; restoredFrom: number | null; resource: VersionedResource }): Promise<number>` (nova versão). Dentro da transação: lê a versão atual (`versions.latest`), compara com `expectedVersion` (diferente → `versionConflict()`, código `CONFLICT` e a mensagem das Global Constraints), chama `resource.write`, grava a auditoria devolvida e `versions.append`.
  - `ListVersionsService.execute(ws, subject, ctx): Promise<VersionItem[]>` (mais nova primeiro, terminando na versão 0 "Padrão" com o valor padrão; `VersionItem = { version; value; restoredFrom; createdAt: string | null; authorName: string | null }`, nomes por `resolve-names.ts`).
  - `RestoreVersionService.execute(ws, actor: Profile, subject, version: number, expectedVersion: number, ctx): Promise<number>` (confere `writers`; versão inexistente → `NOT_FOUND`).
  - Rotas: `GET /config-versions/:subject` e `POST /config-versions/:subject/:version/restore` (corpo `{ version: int }`), ambas `@RequireRoles('owner')`.
- [ ] **Step 1: Testes que falham** (unidade, com repositórios em memória):
  - `commitVersionedChange` com `expectedVersion` diferente → `CONFLICT`, nada gravado.
  - versão nova = última + 1, auditoria e versão na mesma transação (falha da auditoria desfaz tudo).
  - `parseSubject('config:meta_semana')`, `('deadline_rule:123')`, `('x:y')` → `null`.
  - restaurar a versão 2 de 3 grava a 4 com `restoredFrom: 2` e o valor da 2.
- [ ] **Step 2:** `npm test -- versions` → FAIL.
- [ ] **Step 3:** Implementar. Rota com assunto inválido → `NOT_FOUND`.
- [ ] **Step 4:** `npm test -- versions` → PASS; verificação completa.
- [ ] **Step 5:** Commit `feat(config): gravação versionada, histórico e restauração`.

### Task 7: configurações e marca no `/me`

**Files:**
- Create: `src/application/settings/{list-settings,update-setting}.service.ts`, `src/application/settings/setting-resource.ts`, `src/presentation/settings/{settings.controller,settings.schemas,settings.module}.ts`
- Modify: `src/presentation/me/me.mapper.ts`, `src/presentation/me/me.controller.ts`, `src/presentation/me/me.schemas.ts`, `src/app.module.ts`
- Test: specs dos serviços; `test/e2e/settings.e2e-spec.ts`; `test/e2e/me.e2e-spec.ts`

**Interfaces:**
- Consumes: Tasks 4, 5 e 6.
- Produces:
  - `ListSettingsService.execute(ws, ctx): Promise<SettingsView>`, onde `SettingsView = { [K in SettingKey]: { value: SettingValues[K]; version: number } }` (padrão com `version: 0`).
  - `UpdateSettingService.execute(ws, actor: Profile, key: SettingKey, value: unknown, expectedVersion: number, ctx)`: valida por `SETTINGS[key].schema`; no checklist roda `assertStableCodes` contra o valor atual; confere `writers`.
  - `SETTING_RESOURCE: VersionedResource` (restaurar 0 apaga a linha).
  - Rotas: `GET /config` (qualquer papel); `PUT /config/:key` com corpo `{ value, version }`; a chave fora do registro → `NOT_FOUND`. O checklist chega como texto: `PUT /config/publication_checklist` aceita `{ text, version }` e chama `parseChecklist`.
  - `MeResponse` ganha `brand: Brand`.
- [ ] **Step 1: Testes que falham** (e2e):
  - sem nada gravado, `GET /config` devolve a marca com o nome do token e `version: 0` nas três chaves.
  - `PUT /config/brand` como `owner` → 200 e versão 1; `GET /config-versions/config:brand` → versões 1 e 0.
  - `sales` e `strategy` → 403 no `PUT`; `sales` → 200 no `GET`.
  - checklist que troca o código de um item → 422 `SETTING_INVALID`.
  - restaurar a versão 0 da marca e depois trocar o `tenantName` do token → a marca acompanha o nome novo.
  - `PUT` com `version` velha → 409.
  - empresa B não enxerga a marca gravada na A.
  - `GET /me` traz `brand`.
- [ ] **Step 2:** `npm run test:e2e -- settings` → FAIL.
- [ ] **Step 3:** Implementar; `SettingContext` vem de `@CurrentWorkspace().name`.
- [ ] **Step 4:** verificação completa → PASS.
- [ ] **Step 5:** Commit `feat(config): leitura e gravação das configurações e marca no /me`.

### Task 8: produtos

**Files:**
- Create: `src/application/products/{list-products,update-product}.service.ts`, `src/application/products/product-resource.ts`, `src/presentation/products/{products.controller,products.schemas,products.mapper,products.module}.ts`
- Modify: `src/application/profiles/provision-profile.service.ts` (chamar `products.seedDefaults` e `deadlineRules.seedDefaults` na transação que grava o perfil novo), `src/app.module.ts`
- Test: specs; `test/e2e/products.e2e-spec.ts`

**Interfaces:**
- Consumes: Tasks 5 e 6.
- Produces: `GET /products` → `{ products: { code; name; method; kind; priceCents: number | null; active; sortOrder; version }[] }` em `sortOrder`; `PATCH /products/:code` (owner) com corpo `{ priceCents: number | null; active: boolean; version: int }` (`priceCents` inteiro, 0 a 99.999.999.999); `PRODUCT_RESOURCE: VersionedResource` (o valor versionado é `{ priceCents, active }`; padrão `{ priceCents: null, active: true }`).
- [ ] **Step 1: Testes que falham:**
  - o primeiro login numa empresa nova já devolve os 9 produtos.
  - `priceCents: -1` → 400; `priceCents: 99.5` → 400 (não inteiro); `priceCents: "99700"` → 400 (texto); `priceCents: null` → 200; `priceCents: 99700` → devolve `99700`.
  - código inexistente → 404; produto de outra empresa → 404.
  - restaurar a versão 0 → preço nulo e ativo.
- [ ] **Step 2:** `npm run test:e2e -- products` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** verificação completa → PASS.
- [ ] **Step 5:** Commit `feat(config): produtos e preços por empresa com versões`.

### Task 9: feriados e calendário da empresa

**Files:**
- Create: `src/application/holidays/{list-holidays,create-holiday,rename-holiday,archive-holiday,unarchive-holiday}.service.ts`, `src/application/calendar/workspace-calendar.service.ts`, `src/domain/holidays/holiday.errors.ts`, `src/presentation/holidays/{holidays.controller,holidays.schemas,holidays.mapper,holidays.module}.ts`
- Modify: `src/app.module.ts`
- Test: specs; `test/e2e/holidays.e2e-spec.ts`

**Interfaces:**
- Consumes: Tasks 1, 2, 4 (`business_hours`) e 5.
- Produces:
  - `GET /holidays?year=2026&archived=false` → `{ holidays: { id: string | null; date; name; national: boolean; archivedAt: string | null }[] }` em ordem de data. Ano de 2000 a 2100.
  - Escritas, todas owner: `POST /holidays` `{ date, name }` (nome de 2 a 60); `PATCH /holidays/:id` `{ name }`; `POST /holidays/:id/archive`; `POST /holidays/:id/unarchive`. Todas auditadas, sem versão.
  - Data nacional → `CONFLICT` "Esta data já é feriado nacional."; data com feriado ativo da empresa → `CONFLICT` "Já existe um feriado nesta data."; data com feriado arquivado → desarquiva com o nome novo. Desarquivar com outro ativo na data → `CONFLICT`.
  - `WorkspaceCalendarService.forWorkspace(ws): Promise<BusinessCalendar>`: nacionais do ano anterior ao seguinte ao de hoje, mais os feriados ativos da empresa e o `business_hours` da empresa.
- [ ] **Step 1: Testes que falham:**
  - `GET /holidays?year=2028` traz os 11 nacionais, sem nada cadastrado.
  - incluir, renomear, arquivar (some da lista padrão, aparece com `archived=true`) e desarquivar.
  - feriado em 25/12 → 409.
  - `strategy` → 403 nas escritas.
  - id de outra empresa → 404.
  - `forWorkspace` com o feriado municipal de 2026-12-24 e o expediente 09:00 a 17:00 → `addBusinessHours(quarta 23/12/2026 16h, 2)` = segunda 28/12/2026 10h.
- [ ] **Step 2:** `npm run test:e2e -- holidays` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** verificação completa → PASS.
- [ ] **Step 5:** Commit `feat(calendario): feriados da empresa e calendário útil da empresa`.

### Task 10: regras de prazo

**Files:**
- Create: `src/application/deadline-rules/{list-deadline-rules,create-deadline-rule,update-deadline-rule,archive-deadline-rule,unarchive-deadline-rule}.service.ts`, `src/application/deadline-rules/deadline-rule-resource.ts`, `src/presentation/deadline-rules/{deadline-rules.controller,deadline-rules.schemas,deadline-rules.mapper,deadline-rules.module}.ts`
- Modify: `src/app.module.ts`
- Test: specs; `test/e2e/deadline-rules.e2e-spec.ts`

**Interfaces:**
- Consumes: Tasks 5, 6 e 9 (`WorkspaceCalendarService`).
- Produces:
  - `GET /deadline-rules?archived=false` → `{ rules: { id; name; event; eventLabel; offset; unit; role; active; version; archivedAt; exampleDueAt: string }[] }`, onde `exampleDueAt` é o vencimento em ISO se o evento acontecesse agora, pelo calendário da empresa.
  - `GET /deadline-rules/events` → `{ events: { code; label; units }[] }`.
  - Escritas, owner: `POST /deadline-rules` `{ name: 2..80, event, offset: 1..999, unit, role }`; `PATCH /deadline-rules/:id` `{ name, offset, unit, role, active, version }` (o evento não muda), com versão; `POST .../archive` e `POST .../unarchive`, auditados.
  - Evento fora do catálogo ou unidade que o evento não aceita → 422 `SETTING_INVALID`.
  - `DEADLINE_RULE_RESOURCE: VersionedResource`: o valor é `{ name, offset, unit, role, active }`; o padrão é a `initialRule` do evento, ou o primeiro valor gravado para regras criadas pela empresa.
- [ ] **Step 1: Testes que falham:**
  - empresa nova tem as 2 regras iniciais.
  - `exampleDueAt` de `campaign_stalled` com o relógio fixo em sexta 11/12/2026 17h30 → segunda 14/12/2026 08h30.
  - `offset: 0` → 400; evento `"x"` → 422.
  - `PATCH` com versão velha → 409.
  - restaurar a versão 1.
  - regra de outra empresa → 404 no `PATCH`, no histórico e na restauração.
- [ ] **Step 2:** `npm run test:e2e -- deadline-rules` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** verificação completa → PASS.
- [ ] **Step 5:** Commit `feat(calendario): regras de prazo cadastráveis com catálogo de eventos`.

### Task 11: documentação

**Files:**
- Create: `docs/adr/0013-configuracoes-por-empresa-e-cadastros.md`
- Modify: `docs/requisitos.md`: RN-014 passa a dizer que a marca padrão é o nome da empresa no login central e o contato vazio; RF-019 e RF-020 com o que o M01.6 entregou; RF-021 com a exceção da meta indo para o marco do Comercial (estratégias cadastradas).

- [ ] **Step 1:** Escrever o ADR com as decisões: chave e valor por empresa; versões com restauração; nacionais calculados e municipais por empresa; o que é escolha da empresa vira cadastro e o comportamento fica no catálogo do código (estratégias e eventos de prazo); a biblioteca de dias úteis só na API.
- [ ] **Step 2:** Commit `docs(config): ADR de configurações por empresa e requisitos atualizados`; push da `milestone/01-fundacao`.

## Parte 2: web-nodu

### Task 12: schemas e cliente da API

**Files:**
- Create: `src/lib/api/schemas/settings.ts`, `products.ts`, `holidays.ts`, `deadline-rules.ts`, `versions.ts` (+ `.test.ts`)
- Modify: `src/lib/api/client.ts` (`RequestInitApi.method` aceita `'PUT'`), `src/lib/api/schemas/me.ts` (`brand`)

**Interfaces:**
- Produces: schemas zod (`priceCents: z.number().int().nonnegative().nullable()`) que espelham as respostas das Tasks 6 a 10, com os tipos exportados (`Settings`, `Product`, `Holiday`, `DeadlineRule`, `DeadlineEvent`, `VersionItem`).
- [ ] **Step 1:** Testes que falham: cada schema aceita um exemplo real da resposta e recusa um campo obrigatório ausente; `apiSend` com `PUT`.
- [ ] **Step 2:** `npm test -- schemas` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** verificação completa → PASS.
- [ ] **Step 5:** Commit `feat(config): schemas das configurações no cliente da API`.

### Task 13: layout de `/config`, abas, lateral e barra

**Files:**
- Create: `src/app/(app)/config/layout.tsx`, `src/app/(app)/config/page.tsx` (redireciona), `src/app/(app)/config/_components/config-tabs.tsx`, `config-page.tsx` (grade, card de resumo, cards de subparte, conteúdo), `src/app/(app)/config/_utils/config-tabs.ts` (abas, papéis e subpartes), `config-styles.ts` (classes do Kontal, com os tokens da NODU)
- Modify: `src/lib/_utils/navigation/panels.ts` (`SETTINGS_SECTION` com um item: "Configurações", `/config`, ícone `Settings`, papéis `owner` e `strategy`), os testes de navegação, `config/usuarios/**` e `config/registro/**` (renderizar dentro de `ConfigPage`)
- Test: `config-tabs.test.tsx`, `config-page.test.tsx`, `page.test.tsx` de `/config`, os testes existentes ajustados

**Interfaces:**
- Produces:
  - `CONFIG_TABS: readonly { key: 'usuarios' | 'produtos' | 'empresa' | 'checklist' | 'calendario' | 'registro'; label; href; icon; roles: Role[]; sections: readonly { key; label; description; icon }[] }[]`. As subpartes:
    - Usuários: Pessoas, Arquivadas.
    - Produtos: PULSO, PROVA, Avulsos, Versões.
    - Empresa: Identidade, Versões.
    - Checklist: Itens, Versões.
    - Calendário: Feriados, Expediente, Regras de prazo, Versões.
    - Registro: Acessos, Alterações.
  - `visibleTabs(me: Me)`.
  - `<ConfigPage me={Me} tab={TabKey} section={string} children />`: card de resumo com `me.workspace.name` e o rótulo do papel, os cards das subpartes (links `?secao=`; ativo com `aria-current="page"`) e o conteúdo.
- [ ] **Step 1: Testes que falham:**
  - `strategy` vê só a aba Registro e a barra de abas não aparece.
  - `owner` vê as 6 abas na ordem.
  - `/config` redireciona o `owner` para `/config/usuarios` e o `strategy` para `/config/registro`.
  - `sales` em `/config` → mesmo tratamento de papel sem acesso das páginas atuais.
  - a barra lateral tem a seção Configuração com um item só para `owner` e `strategy`, e nenhuma para `sales`.
  - `?secao=` desconhecida cai na primeira subparte.
- [ ] **Step 2:** `npm test -- config` → FAIL.
- [ ] **Step 3:** Implementar seguindo `web-kontal/src/app/(app)/meu-perfil/page.tsx`, `_components/profile-tabs.tsx` e `_utils/profile-tab-styles.ts` (só leitura). Usuários e Registro mudam só o invólucro: as subpartes Arquivadas e Alterações apontam para as rotas e listas que já existem.
- [ ] **Step 4:** verificação completa → PASS.
- [ ] **Step 5:** Commit `feat(config): tela de configurações com abas e lateral`.

### Task 14: Empresa, Checklist e Versões

**Files:**
- Create: `src/actions/settings.ts`, `src/actions/versions.ts`, `src/app/(app)/config/empresa/page.tsx`, `src/app/(app)/config/checklist/page.tsx`, `src/app/(app)/config/_components/brand-form.tsx`, `checklist-form.tsx`, `versions-panel.tsx`
- Test: `.test.tsx` de cada componente e página; `src/actions/settings.test.ts`, `versions.test.ts`

**Interfaces:**
- Consumes: Tasks 12 e 13.
- Produces:
  - `saveSetting(state, form: FormData): Promise<SettingActionState>`: campos `key`, `version`, o campo de empresa (`WORKSPACE_FIELD`, como em `actions/users.ts`) e os valores.
  - `restoreVersion(state, form)`: campos `subject`, `version` (a restaurar), `current` (versão lida).
  - `<VersionsPanel subject versions canRestore />`: lista com "Padrão" na versão 0, autor, data `dd/mm/aaaa hh:mm` no fuso de São Paulo e "Restaurada da versão N"; "Restaurar" pede confirmação e mostra o valor que volta.
  - `CONFLICT` → mensagem das Global Constraints; `SETTING_INVALID` no checklist → erro junto do campo de texto.
- [ ] **Step 1: Testes que falham:**
  - a marca salva mostra o aviso de sucesso.
  - erro de validação fica no campo.
  - conflito mostra o aviso.
  - o checklist mostra o formato `código | nome` e o erro do parser.
  - Versões lista e restaura com confirmação.
  - empresa trocada em outra aba → recusa como em Usuários.
  - funciona sem JavaScript (formulário nativo).
- [ ] **Step 2:** `npm test -- config` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** verificação completa → PASS.
- [ ] **Step 5:** Commit `feat(config): identidade, checklist e versões na tela`.

### Task 15: Produtos

**Files:**
- Create: `src/actions/products.ts`, `src/app/(app)/config/produtos/page.tsx`, `src/app/(app)/config/produtos/_components/product-row.tsx`, `src/lib/_utils/money.ts` (usado pela página e pela Server Action, que ficam em pastas diferentes)
- Test: correspondentes

**Interfaces:**
- Produces:
  - `toCents(input: string): { ok: true; cents: number | null } | { ok: false; message: string }`. Exemplos: `"1.234,56"` → `123456`; `"R$ 997"` → `99700`; `"0,5"` → `50`; `"  "` → `null`; `"-5"` → "O preço não pode ser negativo."; `"abc"` e `"1,234"` → "Preço inválido.". Só aceita vírgula como separador decimal, com até 2 casas, e ponto só como separador de milhar.
  - `toReal(cents: number): string`, que formata em BRL com `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`. Exemplos: `123456` → `"R$ 1.234,56"` e `0` → `"R$ 0,00"`. O campo de edição mostra o valor sem o símbolo (`"1.234,56"`), por uma opção ou função irmã no mesmo arquivo.
  - Nenhum cálculo usa ponto flutuante: a conversão trabalha com as partes inteiras do texto. As subpartes PULSO, PROVA e Avulsos filtram por método; Versões escolhe o produto (`?item=product:<code>`).
- [ ] **Step 1:** Testes que falham: os exemplos de `toCents` e `toReal`; ida e volta `toCents(campo(toReal(n)))` = `n` para 0, 50, 99700 e 123456; a linha mostra o preço em BRL e o "Em uso"; salvar manda `priceCents` inteiro; conflito.
- [ ] **Step 2:** `npm test -- produtos` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** verificação completa → PASS.
- [ ] **Step 5:** Commit `feat(config): produtos e preços na tela`.

### Task 16: Calendário (feriados, expediente e regras de prazo)

**Files:**
- Create: `src/actions/holidays.ts`, `src/actions/deadline-rules.ts`, `src/app/(app)/config/calendario/page.tsx`, `src/app/(app)/config/calendario/_components/holidays-list.tsx`, `holiday-form.tsx`, `business-hours-form.tsx`, `deadline-rules-list.tsx`, `deadline-rule-form.tsx`
- Test: correspondentes

**Interfaces:**
- Produces:
  - Feriados: seletor de ano (o atual e o seguinte por padrão) e o filtro de arquivados. Os nacionais aparecem com o selo "Nacional" e sem ações.
  - Expediente: salva `business_hours` com `saveSetting`.
  - Regras: lista com evento, prazo ("2 horas úteis"), papel e "Se acontecer agora, vence em dd/mm às hh:mm" (de `exampleDueAt`); formulário de nova regra com o evento do catálogo e só as unidades que ele aceita; editar, arquivar e desarquivar.
  - Versões: escolhe Expediente ou uma regra.
- [ ] **Step 1:** Testes que falham: os nacionais sem botões; incluir um feriado em data nacional mostra "Esta data já é feriado nacional."; o expediente com início depois do fim mostra o erro no campo; a regra mostra o vencimento de exemplo; a unidade muda com o evento.
- [ ] **Step 2:** `npm test -- calendario` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** verificação completa → PASS.
- [ ] **Step 5:** Commit `feat(config): calendário com feriados, expediente e regras de prazo`; push da `milestone/01-fundacao`.

### Task 17: conferência no navegador

- [ ] **Step 1:** Com o ambiente local (web 3000, api 3333, auth 3340/3350 e emuladores), entrar como `conferencia@nodu.test`:
  - percorrer as 6 abas na Clínica Aurora;
  - salvar a marca, restaurar o padrão e conferir o nome no resumo;
  - incluir um feriado municipal;
  - editar uma regra e ver o vencimento de exemplo;
  - trocar para o Estúdio Boreal e conferir que nada da Aurora aparece.
- [ ] **Step 2:** Entrar como `teste-mxq93wbv@nodu.test` (sales): sem a seção Configuração na barra, e `/config` não abre.
- [ ] **Step 3:** Capturas no scratchpad. Corrigir o que falhar, com teste antes da correção.
