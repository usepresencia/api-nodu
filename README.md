# api-nodu

API da **NODU by Presencia**: gestão de agência com os painéis Comercial, Operacional e Tráfego pago e o portal do cliente, nos métodos PULSO e PROVA. NestJS 12 + Prisma 7 + PostgreSQL, no padrão do `convencoes.md` (referência: `api-kontal`).

Substitui o backend do ERP legado (`luizantoniotrx/erp-presencia`, Next.js + Supabase). A reescrita é completa e a produção só troca quando ela estiver pronta ([ADR 0001](docs/adr/0001-reescrita-completa-do-erp-legado.md)). O frontend é o [web-nodu](https://github.com/usepresencia/web-nodu).

## Situação

Estrutura inicial: configuração validada, Prisma, rota de saúde, testes unitários e e2e com Firebase Emulators. O plano de trabalho está nas milestones e issues desta repo e no quadro [NODU: Reescrita do ERP](https://github.com/orgs/usepresencia/projects/7).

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

## Rodando localmente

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
npm run test:e2e           # Postgres do docker compose + Firebase Emulators (requer Java 21+)
```

O `test:e2e` sobe os emuladores de Auth e Firestore no projeto `demo-nodu`, que o Firebase não aceita fora do emulador. Nenhum teste fala com um projeto Firebase real.

## Qualidade

`npm run lint`, `npm run typecheck`, `npm run knip` (código morto) e `npm run format:check` rodam no CI, junto com os testes, o build e `npm audit --omit=dev --audit-level=high`.

## Como contribuir

- Uma branch por milestone, derivada da `develop`: `milestone/<numero>-<nome>` (ex.: `milestone/01-fundacao`). As issues da milestone são feitas direto nela, sem branches por issue e sem worktree.
- O PR só é aberto quando a milestone fecha, de `milestone/...` para `develop`, com o template `.github/PULL_REQUEST_TEMPLATE/default.md`.
- Commits com `npm run commit` (Commitizen): Conventional Commits, só a linha de título, escopo em português (`feat(comercial): cadastrar lead da Estratégia A`). O `commitlint` barra corpo, rodapé e travessões.
- `develop` → `main` na publicação; `npm run release` gera a versão e o `CHANGELOG.md`.

## Deploy

O CD (`.github/workflows/cd.yaml`) publica a imagem no GHCR e atualiza a VPS depois do CI na `main`. Ele só roda com a variável de repositório `DEPLOY_ENABLED=true` e os secrets `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY` e `API_DOMAIN`, que serão definidos quando a infraestrutura da NODU existir.
