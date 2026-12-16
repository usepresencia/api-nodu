# M01.4: shell, início e menu (plano de implementação)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** toda tela de `(app)` passa a viver numa moldura com barra lateral de um painel por vez, o `/inicio` ganha o conteúdo do legado na identidade da NODU e os painéis ganham página raiz com estado vazio.

**Architecture:** a navegação é um conjunto de funções puras em `lib/_utils/navigation/` (painéis, item ativo, seções visíveis, painel atual). A barra lateral é um componente de cliente que decide o painel atual e o item ativo pela rota (`usePathname`), com o cookie `nodu-panel` como lembrança; o layout `(app)` só lê o cookie e entrega o `/me`. Componentes do design system (`Card`, `Avatar`, item da barra) com `cva` e os nomes do Penpot.

**Tech Stack:** web-nodu (Next.js 16.5, React 19.2, Tailwind 4, `cva`, Vitest 4 + Testing Library); dependências novas `lucide-react` (^1.93) e `framer-motion` (^15).

**Spec:** `web-nodu/docs/superpowers/specs/2026-12-16-m01-4-shell-inicio-menu-design.md` (aprovado, commit `d0b2833`). Issue [web#3](https://github.com/usepresencia/web-nodu/issues/3), tasks T-27 e T-28.

## Global Constraints

- Só a repo web-nodu, branch `milestone/01-fundacao`, sem worktree; nada vai para a `main` nem para a `develop`.
- Meu perfil fora: nenhuma rota `/meu-perfil`, nenhum link para ela, nenhuma Server Action de nome. O avatar do rodapé não é link.
- Painéis (chave do `/me` → rota → título): `sales` → `/comercial` → Comercial; `operations` → `/operacional` → Operacional; `traffic` → `/trafego` → Tráfego pago. Ordem sempre essa.
- Painéis liberados = chaves de `me.panels` diferentes de `null`. O web não repete a regra de telas ocultas.
- Cookie `nodu-panel`: `path=/`, `max-age=31536000`, `samesite=lax`, gravado só pelo navegador e só quando a rota pertence a um painel só.
- Item de menu só para tela que existe. Neste bloco: Início, Painel (raiz do painel atual), Usuários e acessos (só `owner`), Registro do sistema (`owner` e `strategy`).
- Tema: valores de `semantic/nodu` do Penpot; nenhuma cor literal fora de `src/app/globals.css` (o `npm run lint` roda o `check-tokens`).
- Ícones lucide, `strokeWidth` 2, tamanhos 16, 20 ou 12.
- Larguras: barra 256, recolhida 72, conteúdo até 1600, cabeçalho 64 (tokens `layout.*` do Penpot).
- Textos fixos: "Seu acesso ainda não foi liberado. Fale com o responsável pelo acesso."; "Seu espaço de trabalho: tratamento de leads, operação dos clientes e tráfego pago em um lugar só."; "O painel <Título> chega na próxima etapa da NODU."; descrições dos painéis da tabela do desenho.
- Sem travessões em texto, código e commits. Commits só com a linha de título, escopo em português: `feat(shell): ...`, `feat(inicio): ...`, `docs(shell): ...`.
- Todo arquivo com JSDoc `@module` e `@author presencia.com.br`; JSDoc de uma linha em todo export. Testes ao lado do arquivo, citando o requisito quando cobrem regra (`RF-013`, `RF-014`, `RN-002`).
- Verificação completa: `npm run lint && npm run typecheck && npm run knip && npm run format:check && npm test` (PATH com `~/.nvm/versions/node/v25.9.0/bin`).

## Review Focus

1. Pessoa sem nenhum painel liberado: a barra mostra o nome do workspace sem seta e sem seção de painel, o Início mostra o estado vazio e nenhum cookie é gravado (Tasks 2, 5, 6).
2. Cookie `nodu-panel` com valor inválido ou de painel que a pessoa perdeu: é ignorado e vale o primeiro painel liberado (Task 2).
3. Servidor em UTC perto da meia-noite e do meio-dia: `2026-12-16T02:30:00Z` é "Boa noite" e "terça-feira, 15 de dezembro" em Brasília; `14:59Z` é "Bom dia" e `15:00Z` "Boa tarde" (Task 6).
4. Rotas parecidas: `/comercialx` não acende nem pertence a `/comercial`; `/config/usuarios/arquivadas` acende Usuários e acessos (Task 2).
5. Gaveta do celular: fecha ao navegar e com Escape, devolvendo o foco ao botão de menu (Task 5).

---

### Task 1: Tema igual ao Penpot e símbolo da marca

**Files:**
- Modify: `src/app/globals.css`
- Create: `src/app/globals.test.ts`, `public/brand/nodu-simbolo.svg`

**Interfaces:**
- Produces: classes `max-w-content` (1600px, via `--container-content`) e as cores semânticas com os valores do Penpot; arquivo `/brand/nodu-simbolo.svg`.

- [ ] **Step 1: Teste que falha.** `globals.test.ts` lê o CSS, resolve cada `--color-<nome>: var(--x)` até o hex da camada de marca e compara:

```ts
it.each([
    ['card', '#f9f7ef'], ['popover', '#f9f7ef'], ['muted', '#c5c2af'], ['secondary', '#c5c2af'],
    ['muted-foreground', '#6b6b65'], ['border', '#bdbaa8'], ['input', '#bdbaa8'],
    ['ring', '#636b2f'], ['accent-foreground', '#27292b'],
    ['sidebar-primary', '#ede8d0'], ['sidebar-primary-foreground', '#27292b'],
    ['sidebar-muted', '#3d3f41'], ['sidebar-border', '#3d3f41'],
    ['destructive-foreground', '#f9f7ef'],
])('o token %s tem o valor do Penpot', (token, hex) => {
    expect(resolveColor(css, token)).toBe(hex);
});
it('o conteúdo vai até 1600px', () => expect(css).toMatch(/--container-content:\s*1600px/));
```

- [ ] **Step 2:** `npm test -- globals` → FAIL (hoje os neutros são `color-mix` e o ring é terracota).
- [ ] **Step 3:** Em `globals.css`, trocar os derivados por literais na camada de marca (`--beige-raised: #f9f7ef`, `--beige-sunken: #c5c2af`, `--graphite-muted: #6b6b65`, `--line: #bdbaa8`, `--graphite-raised: #3d3f41`) e ajustar o mapa semântico (`ring` → olive, `accent-foreground` → graphite, `sidebar-primary` → beige, `sidebar-primary-foreground` → graphite, `destructive-foreground` → beige-raised); adicionar `--container-content: 1600px` no `@theme`. `resolveColor` fica no próprio teste.
- [ ] **Step 4:** Exportar pelo Penpot MCP o componente `Marca/Símbolo` como SVG para `public/brand/nodu-simbolo.svg` (cores do arquivo, sem texto).
- [ ] **Step 5:** `npm test -- globals` → PASS; `npm run lint` → "Tokens: nenhuma cor fora do tema."
- [ ] **Step 6:** Commit `feat(shell): alinhar o tema aos tokens do Penpot`.

### Task 2: Navegação por painel (funções puras)

**Files:**
- Create: `src/lib/_utils/navigation/{panels,active-item,visible-sections,current-panel}.ts` e um `.test.ts` ao lado de cada um (menos `panels.ts`)
- Modify: `package.json` (`lucide-react`)

**Interfaces:**
- Produces (`panels.ts`):
  - `type PanelKey = keyof Me['panels']`
  - `type NavItem = { title: string; href: string; icon: LucideIcon; exact?: boolean; aliases?: readonly string[]; roles?: readonly Role[] }` (`roles` ausente = todos; troca o `ownerOnly` do desenho porque o Registro também vale para o Estratégico).
  - `type Panel = { key: PanelKey; title: string; href: string; icon: LucideIcon; description: string; items: readonly NavItem[] }`; `type NavSection = { title: string; items: readonly NavItem[] }`
  - `PANELS: readonly Panel[]` na ordem Comercial, Operacional, Tráfego pago, cada um com `items: [{ title: 'Painel', href: <raiz>, icon: LayoutDashboard, exact: true }]`
  - `MAIN_SECTION: NavSection` (`PRINCIPAL`: Início `/inicio`, ícone `House`) e `SETTINGS_SECTION: NavSection` (`CONFIGURAÇÃO`: Usuários e acessos `/config/usuarios` `roles: ['owner']`; Registro do sistema `/config/registro` `roles: ['owner', 'strategy']`)
  - `panelByKey(key: PanelKey): Panel`
- Produces (`active-item.ts`): `findActiveItem(items: readonly NavItem[], pathname: string): NavItem | undefined`; `panelOwnsPath(panel: Panel, pathname: string): boolean`
- Produces (`visible-sections.ts`): `allowedPanels(me: Me): PanelKey[]`; `visibleSections(me: Me, panel: PanelKey | null): NavSection[]` (PRINCIPAL, a seção do painel com título em maiúsculas, CONFIGURAÇÃO; itens filtrados por `roles`; seção vazia some)
- Produces (`current-panel.ts`): `PANEL_COOKIE = 'nodu-panel'`; `owningPanel(pathname: string, allowed: readonly PanelKey[]): PanelKey | null` (o único painel liberado dono da rota, senão `null`); `currentPanel(pathname: string, allowed: readonly PanelKey[], remembered: string | undefined): PanelKey | null`

Algoritmo do item ativo (o do `lib/menu.js` do legado):

```ts
// comprimento do melhor casamento do item com a rota; 0 = não casa
const match = (item: NavItem, pathname: string) =>
    Math.max(0, ...[item.href, ...(item.aliases ?? [])].map(route =>
        pathname === route || (!item.exact && pathname.startsWith(`${route}/`)) ? route.length : 0));
// ativo = o de maior match > 0; empate fica com o primeiro
```

`panelOwnsPath` = algum item do painel casa com a rota pela mesma regra, sem `exact` (a raiz do painel é dona de tudo abaixo dela).

- [ ] **Step 1: Testes que falham** (navegação de exemplo do legado no teste de `active-item`: Painel `/comercial` exato; Leads `/comercial/leads` com aliases `/comercial/a`, `/comercial/b`, `/comercial/lead`; Entregas `/passagens` em dois painéis):
  - `RF-014: o Painel exato não acende em /comercial/leads`; `RF-014: Leads acende em /comercial/leads/123`; `RF-014: o alias /comercial/lead acende Leads`; `vence o prefixo mais longo`; `/comercialx não casa com /comercial`.
  - `/config/usuarios/arquivadas acende Usuários e acessos`.
  - `owningPanel: /passagens em dois painéis liberados é null`; `/comercial/leads é sales`; `/inicio é null`.
  - `currentPanel: rota de um painel vence o cookie`; `rota de vários ou de nenhum usa o cookie válido`; `cookie inválido ou de painel não liberado vale o primeiro liberado na ordem`; `sem painel liberado é null`.
  - `RF-014: Proprietário vê Usuários e acessos e Registro do sistema`; `Estratégico vê só o Registro`; `Comercial não vê a seção CONFIGURAÇÃO`; `sem painel não há seção de painel`; `allowedPanels ignora os painéis null e mantém a ordem`.
- [ ] **Step 2:** `npm test -- navigation` → FAIL (módulos não existem).
- [ ] **Step 3:** `npm install lucide-react@^1.93`; implementar os quatro arquivos.
- [ ] **Step 4:** `npm test -- navigation` → PASS; `npm run typecheck`.
- [ ] **Step 5:** Commit `feat(shell): navegação por painel com item ativo`.

### Task 3: Componentes Card e Avatar

**Files:**
- Create: `src/lib/_components/ui/card.tsx`, `src/lib/_components/ui/avatar.tsx`, `src/lib/_utils/initials.ts` e testes ao lado

**Interfaces:**
- Produces: `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent` (props de `div`/`h3`/`p` + `className`; `Card` com `variant` do Penpot se o componente tiver variantes, senão só a base); `Avatar({ name, size }: { name: string; size?: 'sm' | 'default' })` que mostra `initials(name)` com `aria-hidden` e o nome fica para o texto ao lado; `initials(name: string): string`.
- Medidas, raios e tipografia: ler `Card` e `Avatar` no Penpot MCP.

- [ ] **Step 1: Testes que falham:** `initials('Ana Paula Souza')` → `'AS'`; `initials('Ana')` → `'A'`; `initials('  ana   souza ')` → `'AS'`; `initials('')` → `''`. `Card` renderiza o título como heading e repassa `className`; `Avatar` mostra as iniciais.
- [ ] **Step 2:** `npm test -- card avatar initials` → FAIL.
- [ ] **Step 3:** Implementar com `cva` e `cn`, só com classes do tema.
- [ ] **Step 4:** `npm test -- card avatar initials` → PASS.
- [ ] **Step 5:** Commit `feat(shell): componentes Card e Avatar`.

### Task 4: Páginas raiz dos painéis

**Files:**
- Create: `src/lib/auth/require-panel.ts`, `src/lib/_components/panel-empty-page.tsx`, `src/app/(app)/{comercial,operacional,trafego}/page.tsx` e testes ao lado

**Interfaces:**
- Consumes: `PanelKey`, `panelByKey` (Task 2).
- Produces: `requirePanel(panel: PanelKey): Promise<Me>` (sem nível → `redirect('/inicio')`); `PanelEmptyPage({ panel }: { panel: PanelKey })` (título do painel em `h1` e "O painel <Título> chega na próxima etapa da NODU."). Cada página: `metadata.title` = título do painel; `await requirePanel(<chave>)` e `<PanelEmptyPage panel=<chave> />`.

- [ ] **Step 1: Testes que falham:** `RN-002: sem nível no painel volta para /inicio` (mock de `requireSession` com `sales: null`, espera `redirect('/inicio')`); `com nível devolve o perfil`; `/trafego mostra "O painel Tráfego pago chega na próxima etapa da NODU."`.
- [ ] **Step 2:** `npm test -- require-panel comercial operacional trafego` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Mesmo comando → PASS.
- [ ] **Step 5:** Commit `feat(shell): páginas raiz dos painéis`.

### Task 5: Moldura com a barra lateral

**Files:**
- Create: `src/lib/_components/ui/sidebar.tsx`, `src/lib/_components/shell/{app-shell,sidebar,panel-switcher,nav-item,user-menu}.tsx` e testes ao lado (`sidebar.test.tsx`, `panel-switcher.test.tsx`, `user-menu.test.tsx`, `ui/sidebar.test.tsx`)
- Modify: `src/app/(app)/layout.tsx`, `package.json` (`framer-motion`)
- Move: `src/app/(app)/sem-ambiente/` → `src/app/(auth)/sem-ambiente/` (`git mv`, com o teste; continua chamando `requireSession`)

**Interfaces:**
- Consumes: Tasks 2 e 3; `logoutAction` de `@/actions/session`.
- Produces:
  - `ui/sidebar.tsx` (estrutura do `web-kontal/src/lib/_components/ui/sidebar.tsx`): `SidebarBody({ children, mobileTitle })` com versão de computador recolhida em 72 que abre em 256 ao passar o mouse (e com foco dentro dela) e versão de celular com barra de 64 no topo (botão "Abrir menu" com `aria-expanded`, símbolo e `mobileTitle`) e gaveta que fecha ao mudar o `pathname`, com Escape e no botão "Fechar menu"; `useSidebar(): { open: boolean }`.
  - `AppShell({ me, rememberedPanel, children }: { me: Me; rememberedPanel: string | undefined; children: ReactNode })`: barra + conteúdo em painel claro de canto arredondado no computador, `max-w-content`.
  - `Sidebar({ me, rememberedPanel })` (`'use client'`): `usePathname`, `currentPanel`, grava o cookie com `owningPanel` num `useEffect` quando o valor muda; cabeçalho com `/brand/nodu-simbolo.svg`, "NODU" e `PanelSwitcher`; seções de `visibleSections` com título em maiúsculas; item ativo por `findActiveItem` sobre os itens visíveis; `UserMenu` no rodapé.
  - `PanelSwitcher({ panels, current, workspaceName })`: sem painel → nome do workspace sem botão; um painel → nome sem seta; vários → botão com o nome e seta, `aria-expanded`, lista "Ir para <Título>" com link para a raiz de cada outro painel liberado.
  - `NavItem({ item, active })`: link com `cva` (padrão texto `sidebar-foreground`, hover `bg-sidebar-muted`, ativo pílula `bg-sidebar-primary text-sidebar-primary-foreground font-semibold` e `aria-current="page"`, `focus-visible:ring-ring`); recolhida mostra só o ícone (20) com `title`.
  - `UserMenu({ name })`: `Avatar` e o nome sem link; formulário com `logoutAction` e botão Sair com estado de carregando (`useFormStatus`, `disabled` e texto "Saindo...").
  - `(app)/layout.tsx`: `const me = await requireSession(); const remembered = (await cookies()).get(PANEL_COOKIE)?.value;` e `<AppShell me={me} rememberedPanel={remembered}>`.

- [ ] **Step 1: Testes que falham** (`usePathname` mockado; `document.cookie` lido no jsdom):
  - `RF-014: em /comercial a seção COMERCIAL mostra o Painel com aria-current="page"`.
  - `RF-014: Comercial não vê Usuários e acessos nem Registro do sistema`; `Proprietário vê os dois`.
  - `em /comercial/x grava nodu-panel=sales com path=/ e samesite=lax`; `em /inicio não grava o cookie e usa o painel lembrado`.
  - `sem painel liberado mostra o nome do workspace e nenhuma seção de painel`.
  - `o seletor com dois painéis abre com aria-expanded e lista "Ir para Operacional"`; `com um painel não há botão`.
  - `o rodapé mostra o nome sem link e o botão Sair`; `Sair fica desativado com "Saindo..." enquanto envia`.
  - `a gaveta fecha ao mudar a rota`; `Escape fecha a gaveta e devolve o foco ao botão Abrir menu`.
  - `nenhum link aponta para /meu-perfil`.
- [ ] **Step 2:** `npm test -- shell sidebar` → FAIL.
- [ ] **Step 3:** `npm install framer-motion@^15`; implementar; ler `Sidebar` e `Sidebar/Item` no Penpot MCP para espaçamentos, raios e tipografia; mover o `sem-ambiente`.
- [ ] **Step 4:** `npm test` (suíte inteira) → PASS; `npm run lint && npm run typecheck && npm run knip`.
- [ ] **Step 5:** Commit `feat(shell): moldura com a barra lateral de um painel por vez`.

### Task 6: Início

**Files:**
- Modify: `src/app/(app)/inicio/page.tsx`, `src/app/(app)/inicio/page.test.tsx`
- Create: `src/app/(app)/inicio/_utils/greeting.ts` (+ teste), `src/app/(app)/inicio/_components/panel-cards.tsx`

**Interfaces:**
- Consumes: `allowedPanels`, `PANELS`/`panelByKey` (Task 2); `Card` (Task 3).
- Produces: `greeting(now: Date): 'Bom dia' | 'Boa tarde' | 'Boa noite'` (12h e 18h, hora de `America/Sao_Paulo`); `longDate(now: Date): string` (`Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: 'numeric', month: 'long' })`); `firstName(name: string): string`; `PanelCards({ panels }: { panels: readonly PanelKey[] })` com um `Card` por painel (ícone 20, título, descrição) ligando à raiz.
- A página: data em maiúsculas pequenas com `text-muted-foreground`; `h1` "<saudação>, <primeiro nome>!"; a frase fixa; `h2` "Seus painéis" com os cartões ou o estado vazio. Sem botões de Sair, Usuários ou Registro (estão na barra) e sem logo (está na barra).

- [ ] **Step 1: Testes que falham** (`vi.setSystemTime`):
  - `greeting`: `2026-12-16T14:59:00Z` → `'Bom dia'`; `15:00Z` → `'Boa tarde'`; `21:00Z` → `'Boa noite'`; `2026-12-16T02:30:00Z` → `'Boa noite'`.
  - `longDate`: `2026-12-16T13:00:00Z` → `'quarta-feira, 16 de dezembro'`; `2026-12-16T02:30:00Z` → `'terça-feira, 15 de dezembro'`.
  - `firstName('Ana Paula Souza')` → `'Ana'`.
  - `RF-013: cumprimenta pelo primeiro nome com a hora de Brasília` (heading "Bom dia, Ana!").
  - `RF-013: mostra um cartão por painel liberado com a descrição e o link para a raiz` (Comercial e Operacional sim, Tráfego pago não).
  - `RF-013: sem painel mostra "Seu acesso ainda não foi liberado. Fale com o responsável pelo acesso."`.
  - `não tem mais o botão Sair nem os links de configuração` (agora na barra).
- [ ] **Step 2:** `npm test -- inicio` → FAIL.
- [ ] **Step 3:** Implementar; apagar o `PANEL_LABELS` provisório (nomes vêm de `PANELS`).
- [ ] **Step 4:** `npm test -- inicio` → PASS; `npm run knip`.
- [ ] **Step 5:** Commit `feat(inicio): saudação, data e cartões dos painéis`.

### Task 7: ADR, issue do pacote e conferência

**Files:**
- Create: `docs/adr/0003-shell-com-um-painel-por-vez.md` (formato das ADRs 0001 e 0002: Contexto, Decisão, Consequências, Status "Aceita (16/12/2026)")

- [ ] **Step 1:** Escrever a ADR com: estrutura do Kontal com a identidade da NODU; um painel por vez com seletor; painel atual e item ativo decididos no cliente pela rota com o cookie `nodu-panel`; navegação filtrada pelo `/me` (o web só esconde o que a API negou); item de menu só quando a tela existe; componentes do design system no web-nodu enquanto o `@usepresencia/ui` não existe.
- [ ] **Step 2:** Abrir a issue no web-nodu "Mover Card, Avatar, Sidebar e o item da barra para o @usepresencia/ui" com milestone "M01: Fundação", rótulos `type: chore` e `area: plataforma` (conferir os rótulos existentes com `gh label list`), citando a ADR 0003 e as convenções 6.2 e 8; pôr o link da issue na ADR.
- [ ] **Step 3:** Verificação completa (Global Constraints) → tudo verde; `npm audit --omit=dev --audit-level=high` → sem achados.
- [ ] **Step 4:** Conferência no navegador com os serviços locais (web-nodu em 3000, auth local com emuladores): como Proprietário e como Comercial, conferir barra recolhida e aberta, seletor, item ativo em `/config/usuarios/arquivadas`, cookie após abrir `/operacional`, Início, gaveta em 390px de largura e o Sair. Capturas no scratchpad.
- [ ] **Step 5:** Commit `docs(shell): ADR do shell com um painel por vez` e push para `milestone/01-fundacao`; comentar na web#3 o que entrou (T-27 e T-28) e o que ficou (T-29 na M10, T-30 adiada).
