# api-nodu

API da **NODU by Presencia**: gestão de agência com os painéis Comercial, Operacional e Tráfego pago e o portal do cliente, nos métodos PULSO e PROVA. NestJS 12 + Prisma 7 + PostgreSQL, no padrão do `convencoes.md` (referência: `api-kontal`).

Substitui o backend do ERP legado (`luizantoniotrx/erp-presencia`, Next.js + Supabase). A reescrita é completa e a produção só troca quando ela estiver pronta ([ADR 0001](docs/adr/0001-reescrita-completa-do-erp-legado.md)). O frontend é o [web-nodu](https://github.com/usepresencia/web-nodu).

## Situação

Login pelo login central, perfis, papéis e acesso por painel, administração de usuários (edição, arquivar e restaurar; o convite é do login central), eventos de acesso do login central por webhook, auditoria das mudanças de perfil e registro de acessos, rota de saúde, testes unitários e e2e. O plano de trabalho está nas milestones e issues desta repo e no quadro [NODU: Reescrita do ERP](https://github.com/orgs/usepresencia/projects/7).

| Documento                                              | Conteúdo                                                                                |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| [docs/plano-de-migracao.md](docs/plano-de-migracao.md) | Milestones, ordem de trabalho, decisões pendentes do dono e riscos do cutover           |
| [docs/requisitos.md](docs/requisitos.md)               | Registro mestre dos requisitos (RF, RN, RNF) da NODU, com as issues que atendem cada um |
| [docs/legado/](docs/legado/README.md)                  | Levantamento do ERP legado por área: modelo de dados, regras, rotas e riscos            |
| [docs/adr/](docs/adr)                                  | Decisões de arquitetura                                                                 |

## Arquitetura

Camadas na raiz de `src/` (convenções, seção 3.2):

```
src/
  config/            variáveis de ambiente (zod) e configurações derivadas
  domain/            entidades, objetos de valor, políticas, erros e interfaces de repositório
  application/       um caso de uso por arquivo: <verbo>-<substantivo>.service.ts
  infrastructure/    Prisma, gateways externos, logging, relógio
  presentation/      controllers, schemas de entrada, módulos, filtros e pipes
  main.ts  app.module.ts  app.setup.ts
```

As setas apontam para dentro: o domínio não conhece Nest, Prisma nem HTTP. Imports com o alias `@/` e o sufixo `.js` (`import { x } from '@/config/x.js'`). Todo arquivo começa com o bloco JSDoc com `@module` e `@author`.

## Autenticação

O login é do login central (`AUTH_ISSUER`). A API valida o access token com `@usepresencia/auth/api`: assinatura, emissor, audience `api-nodu`, escopo `api` e validade. Token recusado responde 401, sem o escopo 403, sem e-mail 403 `ACCESS_NOT_GRANTED` e, se as chaves do login central não puderem ser obtidas, 503.

Quem entra e quem sai é decidido no login central (ADR 0002 do auth): o token traz a empresa (`tenant`, UUID v4, e `tenantName`) e `noduMemberships` com todas as empresas NODU da pessoa (`{ companyId, role, name }`). A API toma a empresa só do token: sem `tenant`, 401; com `tenant` sem vínculo em `noduMemberships`, 403 `ACCESS_NOT_GRANTED`; o papel vem do vínculo daquela empresa. `GET /me` devolve `workspace` (a empresa do token) e `workspaces` (as empresas NODU da pessoa, em ordem alfabética). Na primeira chamada de quem tem o vínculo e ainda não tem perfil, a API o cria com o papel do token. Perfil inativo ou arquivado recebe 403 `ACCESS_NOT_GRANTED`. As rotas exigem painel e nível com `@RequirePanel(painel, nível)` e financeiro com `@RequireFinancial()` ([ADR 0006](docs/adr/0006-identidade-e-papeis-da-nodu.md)).

Perfil ativo com papel vira membro do produto `nodu` em `workspaces/{empresa}/products/nodu/members/{uid}` no Firestore, que a tela `/produtos` do login central lê ([ADR 0009](docs/adr/0009-nodu-na-tela-de-produtos-do-login-central.md)).

| Rota                              | O que faz                                                          |
| --------------------------------- | ------------------------------------------------------------------ |
| `GET /api/v1/me`                  | Próprio perfil com o nível em cada painel e o acesso ao financeiro |
| `PATCH /api/v1/me`                | Troca o próprio nome (2 a 80 caracteres)                           |
| `GET /api/v1/profiles/names?ids=` | Id e nome de até 200 perfis                                        |

Administração de usuários, auditoria e registro de acesso ([ADR 0011](docs/adr/0011-auditoria-por-unidade-de-trabalho.md)). Convidar, reenviar e cancelar convites é no login central, chamado pelo web-nodu. As rotas de papel respondem 403 `FORBIDDEN` a quem não o tem:

| Rota                                          | Quem                     | O que faz                                                 |
| --------------------------------------------- | ------------------------ | --------------------------------------------------------- |
| `GET /api/v1/users?archived=`                 | Proprietário             | Lista as pessoas, ativas ou arquivadas                    |
| `PATCH /api/v1/users/:id`                     | Proprietário             | Edita papéis e acessos                                    |
| `POST /api/v1/users/:id/archive` e `/restore` | Proprietário             | Arquiva e restaura (exclusão lógica)                      |
| `POST /api/v1/accesses`                       | Logado                   | Registra o login (204, repetição em 30 min conta uma vez) |
| `GET /api/v1/audit/changes`                   | Proprietário             | Últimas 80 mudanças auditadas                             |
| `GET /api/v1/audit/accesses`                  | Proprietário, Estratégia | Últimos 80 acessos                                        |

## Eventos de acesso

`POST /api/v1/access-events` recebe os eventos do login central (`access.granted`, `access.changed`, `access.revoked`; `access.invited` é ignorado), fora do login. A assinatura `X-Presencia-Signature: t=<unix>,v1=<hmac-sha256 hex de "<t>.<corpo>">` com `ACCESS_WEBHOOK_SECRET` é conferida sobre o corpo cru, com 5 minutos de tolerância; sem ela, 401. O corpo traz o vínculo como está na entrega: `status` `active` cria ou reativa o perfil e põe o papel do evento como principal (ficam os cargos extras abaixo dele; os de cima saem); `disabled` ou nulo desativa. O webhook não liga perfil por e-mail: um perfil sem login com o mesmo e-mail espera o primeiro login com e-mail verificado (ADR 0007). A situação ativa só muda por aqui: `PATCH /api/v1/users/:id` grava papéis e telas ocultas. Cada evento é aplicado uma vez (`access_events_applied`), e um evento mais antigo que o último aplicado da mesma pessoa é descartado. Evento de outro produto ou workspace, ou de um tipo que a NODU não conhece, responde 204 sem gravar. As mudanças vão para a auditoria com origem `integration`. Os registros com mais de 30 dias são apagados a cada evento, menos o último de cada pessoa.

Para trocar o segredo sem parar: ponha o atual em `ACCESS_WEBHOOK_SECRET_PREVIOUS` e o novo em `ACCESS_WEBHOOK_SECRET`, troque no catálogo do auth e, depois, esvazie `ACCESS_WEBHOOK_SECRET_PREVIOUS`.

O login também confere o token contra os eventos: se o vínculo da pessoa mudou depois que o token foi emitido (uma revogação, por exemplo), o perfil não é criado com esse token e a pessoa precisa entrar de novo.

## Rodando localmente

O `.env.example` já aponta para o login central local: o `api-auth-presencia` e o `web-auth-presencia` em `http://localhost:3340`. O primeiro proprietário entra pelo `access-grant` do api-auth-presencia; o `ACCESS_WEBHOOK_SECRET` é o segredo que o `products.mjs save` mostra ao cadastrar a NODU com webhook para `http://localhost:3333/api/v1/access-events`.

```bash
cp .env.example .env
docker compose up -d db
npm install
npm run prisma:deploy
npm run prisma:generate
npm run start:dev          # http://localhost:3333/api/v1/health
```

Para instalar pacotes `@usepresencia/*`, defina `NODE_AUTH_TOKEN` com escopo `read:packages`.

## Testes

```bash
npm run test               # unitários (*.spec.ts ao lado do código)
npm run test:cov           # com cobertura mínima de 80%
npm run test:e2e           # Postgres do docker compose
```

Os e2e criam o banco `nodu_e2e` no começo da rodada, aplicam as migrações e o apagam no fim; o `DATABASE_URL` não é usado. Para outro servidor, defina `E2E_DATABASE_URL` (o nome do banco precisa terminar em `_e2e`).

## Qualidade

`npm run lint`, `npm run typecheck`, `npm run knip` (código morto) e `npm run format:check` rodam no CI, junto com os testes, o build e `npm audit --omit=dev --audit-level=high`.

## Como contribuir

- Uma branch por milestone, derivada da `develop`: `milestone/<numero>-<nome>` (ex.: `milestone/01-fundacao`). As issues da milestone são feitas direto nela, sem branches por issue e sem worktree.
- O PR só é aberto quando a milestone fecha, de `milestone/...` para `develop`, com o template `.github/PULL_REQUEST_TEMPLATE/default.md`.
- Commits com `npm run commit` (Commitizen): Conventional Commits, só a linha de título, escopo em português (`feat(comercial): cadastrar lead da Estratégia A`). O `commitlint` barra corpo, rodapé e travessões.
- `develop` → `main` na publicação; `npm run release` gera a versão e o `CHANGELOG.md`.

## Deploy

O CD (`.github/workflows/cd.yaml`) publica a imagem no GHCR e atualiza a VPS depois do CI na `main`. Ele só roda com a variável de repositório `DEPLOY_ENABLED=true` e os secrets `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY` e `API_DOMAIN`, que serão definidos quando a infraestrutura da NODU existir.

A primeira implantação com multiempresa tem ordem própria (banco vazio, catálogo com `tenantLogin`, api e web juntos): veja a seção "Implantação" da [ADR 0012](docs/adr/0012-nodu-multiempresa.md).
