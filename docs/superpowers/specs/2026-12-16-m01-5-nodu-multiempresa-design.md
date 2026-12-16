# M01.5: NODU multiempresa (desenho)

Repositórios: `auth-sdk`, `api-auth-presencia`, `api-nodu`, `web-nodu`. Vem antes de configurações e calendário útil (decisão do dono, 16/12/2026). Requisito relacionado: RNF-036 (NODU pronta para revenda).

## Intenção

A NODU deixa de atender uma empresa só (`NODU_WORKSPACE_ID`) e passa a atender todas as empresas (tenants) que têm o produto NODU no login central. Dentro da NODU, a pessoa navega só entre as empresas em que tem a NODU; a tela de produtos do login central continua sendo o lugar onde ela vê todos os produtos. Trocar de empresa dentro da NODU reautentica a pessoa na empresa nova: o token passa a ser daquela empresa.

Fazer agora é barato: a api-nodu tem 4 tabelas e nenhuma tela de negócio. Depois de Leads e Clientes, a mesma mudança custa muito mais.

## Decisões do dono

- A NODU é multiempresa.
- Trocar de empresa dentro do produto reautentica na empresa nova: um novo `/authorize` para a empresa escolhida, que não pede senha enquanto a sessão central estiver viva (sem `prompt=login`).
- Caminho A: o token é emitido para a empresa escolhida, e a api-nodu lê a empresa só do token.
- O cabeçalho da barra lateral é um seletor de empresa em dropdown, igual ao do Kontal. Com uma empresa só, o dropdown some e aparece só o nome da empresa atual.
- A troca de setor (painel) é um botão na barra, para quem tem permissão em mais de um painel.
- Uma rota da NODU devolve as empresas NODU às quais a pessoa tem acesso.

## Objetivos

1. O login central emite o access token da NODU para uma empresa: claims `tenant` (id do workspace) e `tenantName`.
2. A api-nodu tira a empresa do token, guarda tudo por empresa e devolve no `/me` a empresa atual e a lista das empresas NODU da pessoa.
3. O web-nodu prende a sessão à empresa em que a pessoa entrou e troca de empresa com um novo login.
4. A barra lateral ganha o seletor de empresa no cabeçalho e o botão de troca de setor.

## Fora deste bloco

- Kontal: nada muda nele. O formato novo das claims é compatível (campo a mais) e a exigência de empresa só vale para o client que ligar a opção.
- Carga dos dados do legado (api#10): quando vier, carrega na empresa da Presencia.
- Tela de criação de empresas: empresas e produtos continuam cadastrados no login central.

## Não pode acontecer

- Uma pessoa ver ou alterar dados de uma empresa em que ela não tem a NODU, por qualquer caminho (token antigo, cabeçalho forjado, evento de webhook, id na URL).
- Um token sem `tenant` ser aceito pela api-nodu.
- A empresa se perder na renovação do token (refresh): o token renovado continua sendo da mesma empresa.
- O Kontal ou outro client quebrar por causa da exigência de empresa.

## Abordagens consideradas

| Abordagem | Troca | Escolha |
|---|---|---|
| A: token emitido para a empresa (`tenant` no token, novo login na troca) | Mexe em 4 repositórios e pede versão nova do `auth-sdk`; a empresa vem assinada pelo auth | **Sim** (dono) |
| B: reautenticação só na NODU, empresa num cabeçalho conferido contra os vínculos | Menos repositórios; a empresa ativa fica numa escolha do web e o token vale para todas as empresas | Não |
| Continuar com uma empresa só e seletor levando a outro produto | Sem mudança na base; não atende "NODU multiempresa" | Não |

## Como fica

### Login central (`api-auth-presencia`)

- O catálogo do produto (`products/{produto}` no Firestore) ganha a opção `tenantLogin: true`. Só a NODU liga agora.
- O `/authorize` aceita o parâmetro `tenant` (id do workspace, formato `[A-Za-z0-9_-]{1,128}`, o mesmo aceito hoje para workspace; fora dele é `invalid_request`). Para client com `tenantLogin`: *(formato: decisão de quem escreveu o desenho)*
  - `tenant` informado e a pessoa tem o produto ativo naquele workspace ativo: o access token sai com `tenant` e `tenantName`.
  - `tenant` informado sem acesso: erro `access_denied` de volta ao produto.
  - `tenant` ausente e a pessoa tem o produto em uma empresa só: usa essa empresa.
  - `tenant` ausente com mais de uma empresa: erro `tenant_required` de volta ao produto.
- A empresa fica presa à concessão (grant): a renovação do token mantém o mesmo `tenant`. Se o acesso àquela empresa acabar, a renovação falha como hoje falha para acesso revogado.
- A claim `<produto>Memberships` continua listando todas as empresas do produto em que a pessoa tem vínculo (não só o `tenant`), com as mesmas regras de hoje (produto bloqueado fica de fora), e passa a trazer o nome: `{ companyId, role, name }`. É a fonte do dropdown.
- Não há restrição para mudar o `AccountService` ou o contrato de `firebaseClaims`: quem implementa escolhe onde injetar `tenant` e `tenantName`.
- Client sem `tenantLogin` não muda nada.

### `auth-sdk` (`@usepresencia/auth`)

- `startLogin({ returnTo, tenant })`: com `tenant`, manda o parâmetro ao `/authorize`.
- O erro `tenant_required` vira um código próprio de `WebAuthError` (`TENANT_REQUIRED`), para o produto saber que precisa mandar a pessoa escolher.
- Nova versão minor (0.3.0). Publicar o pacote precisa da confirmação do dono.

### api-nodu

- Sai o `NODU_WORKSPACE_ID` (env, provider, `.env.example`, README).
- O guard de autenticação exige a claim `tenant` e um vínculo da NODU para aquele `tenant` em `noduMemberships`; o papel vem desse vínculo. Sem `tenant`: 401. Com `tenant` sem vínculo: 403 com o código de acesso não liberado que já existe.
- Acesso revogado com token ainda válido: vale a regra que já existe. O webhook `access.revoked` desativa o perfil daquela empresa e a api recusa perfil inativo em toda requisição, sem esperar o token expirar. O `tenantName` só se atualiza na renovação do token, o que é aceitável.
- Toda requisição autenticada leva a empresa (`workspaceId`) até a aplicação; os repositórios sempre filtram por ela. Nenhum caso de uso recebe a empresa do corpo, da URL ou de um cabeçalho.
- Banco: `workspace_id` (texto, obrigatório) em `profiles`, `audit_logs`, `access_logs` e `access_events_applied`. Únicos passam a ser por empresa: `(workspace_id, auth_sub)` e `(workspace_id, email)`. Já existe um banco da NODU na VPS de produção, montado em 14/12 com a empresa Presencia Ltda. Por isso a migração não apaga nada: preenche o `workspace_id` das linhas existentes com o workspace que era o `NODU_WORKSPACE_ID` (Presencia Ltda), o único que existia, e só depois torna a coluna obrigatória. *(decisão de quem escreveu o desenho)*
- Webhook de acesso: aceita eventos de qualquer workspace do produto NODU (antes ignorava os de outro workspace) e aplica no perfil daquela empresa. Evento de outro produto continua ignorado com 204.
- `/me` devolve `workspace: { id, name }` (do token: `tenant` e `tenantName`) e `workspaces: { id, name }[]` (de `noduMemberships`, em ordem alfabética do nome). Esta é a rota que devolve as empresas NODU da pessoa.
- Auditoria e registro de acessos gravam e listam só a empresa atual.

### web-nodu

- Sai o `NODU_WORKSPACE_ID`. A gestão de acessos no auth (`access-management.ts`) usa a empresa do `/me` (`workspace.id`).
- Entrada pela tela de produtos (`/?empresa=<id>`): se a sessão já é dessa empresa, vai ao Início; senão, novo login com `tenant=<id>`. A página `/sem-ambiente` deixa de existir (com o caminho dela no proxy e nos testes).
- Rota de login aceita `empresa` além de `returnTo` e chama `startLogin({ returnTo, tenant })`.
- Login sem empresa informada: o web manda a última empresa usada, guardada no cookie `nodu-tenant` (mesmas opções do `nodu-panel`). Sem cookie, vai sem `tenant`; com `TENANT_REQUIRED`, leva à tela de produtos do login central para a pessoa escolher.
- `access_denied` no retorno de um login com `tenant` (cookie `nodu-tenant` velho, empresa desativada ou `?empresa=` sem acesso): o web apaga o `nodu-tenant` e leva à tela de produtos do login central. Nunca tenta de novo sozinho, para não entrar em laço. *(decisão de quem escreveu o desenho)*
- Trocar no dropdown é ir a `/api/auth/login?empresa=<id>&returnTo=/inicio`. O `finishLogin` já apaga a sessão anterior e abre a nova; o cookie `nodu-tenant` é atualizado no callback.
- `nodu-panel` continua valendo entre empresas: painel não liberado na empresa nova é ignorado (regra que já existe).

### Barra lateral (substitui o seletor de painel do desenho do M01.4)

- **Cabeçalho**: símbolo, "NODU" e, embaixo, a empresa atual (`me.workspace.name`). Com mais de uma empresa em `me.workspaces`, o nome vira botão com seta que abre um dropdown com as outras empresas (`aria-expanded`, Escape fecha e devolve o foco, clique fora fecha); cada opção leva ao login da empresa. Com uma empresa, só o nome. Enquanto a troca acontece, o botão fica desativado.
- **Troca de setor**: logo abaixo do divisor do cabeçalho, um botão com o ícone e o nome do painel atual e uma seta, que abre a lista "Ir para <Painel>" com os outros painéis liberados. Só aparece para quem tem mais de um painel; quem tem um ou nenhum não vê o botão. Recolhida, mostra só o ícone com `title`.
- O componente `PanelSwitcher` do cabeçalho sai; o comportamento dele (lista, Escape, `aria-expanded`) vai para o botão de setor.

## Organização do código

- api-nodu: a empresa da requisição é um valor de domínio (`WorkspaceId`) entregue pelo guard; os repositórios Prisma recebem a empresa em cada consulta. A camada de apresentação continua sem importar infraestrutura (convenções 3.2).
- web-nodu: `lib/_components/shell/tenant-switcher.tsx` (cabeçalho) e `lib/_components/shell/panel-switcher.tsx` reaproveitado como botão de setor, saindo do cabeçalho; `lib/auth/tenant-cookie.ts` para o `nodu-tenant`.
- ADRs: `api-nodu/docs/adr/0012-nodu-multiempresa.md` (empresa no token, dados por empresa, fim do `NODU_WORKSPACE_ID`); `web-nodu/docs/adr/0003` revista (seletor de empresa no cabeçalho, botão de setor); no auth, uma ADR para o login por empresa (`tenantLogin`).

## Testes que provam o bloco

- Auth: `tenant` válido sai no token; `tenant` fora do formato é `invalid_request`; `tenant` sem acesso dá `access_denied`; ausente com uma empresa escolhe essa; ausente com várias dá `tenant_required`; refresh mantém o `tenant`; client sem `tenantLogin` não muda.
- api-nodu: a migração preenche o `workspace_id` das linhas existentes; token sem `tenant` é 401; `tenant` sem vínculo é 403; dados de uma empresa não aparecem em outra (perfis, usuários, auditoria, acessos), com e2e de duas empresas; webhook de outra empresa NODU cria o perfil nela; `/me` lista as empresas.
- web-nodu: `access_denied` com `tenant` apaga o `nodu-tenant` e vai à tela de produtos; `/?empresa=` da mesma empresa vai ao Início e de outra inicia login com `tenant`; `TENANT_REQUIRED` leva à tela de produtos; dropdown some com uma empresa; botão de setor some com um painel.
- Conferência de ponta a ponta com duas empresas NODU nos emuladores.

## Regras de entrega

- Branches: `milestone/01-fundacao` no api-nodu e no web-nodu; no auth, a branch da PR #101 (`feat/issue-100-acesso-central-convites`) no api-auth-presencia; no `auth-sdk`, uma branch de feature. Nada vai para `main` nem `develop`; merges e publicação do pacote só com o dono.
- Commits só com a linha de título no api-nodu e no web-nodu; com trailer no auth.
- Auth local com emuladores; nunca o de produção.

## O que fica com quem implementa

- Como prender o `tenant` na concessão do `oidc-provider` (dado do grant, parâmetro extra persistido ou escopo dinâmico), desde que a renovação mantenha a empresa.
- Nome exato do erro de acesso não liberado reaproveitado na api-nodu e o texto da tela de escolha quando faltar empresa.
- Ícones e detalhes visuais do dropdown e do botão de setor, a partir do Penpot (`Select/Item`, `Menu/Item`, `Sidebar`).
