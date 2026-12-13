# 0004. Banco PostgreSQL próprio e carga dos dados do Supabase

## Contexto

O legado usa um único projeto Supabase como produção (banco, Auth e Storage). A NODU usa Prisma sobre PostgreSQL e o login central, e o `convencoes.md` não prevê Supabase. As migrações do legado não batem com o banco real: algumas mudanças foram aplicadas pelo painel ou agrupadas.

## Decisão

- A NODU tem banco PostgreSQL próprio, com schema definido pelas migrações do Prisma.
- Os dados do Supabase entram por scripts de carga idempotentes, com contagem de linhas por tabela antes e depois, ensaiados em homologação.
- Os arquivos dos três buckets do Storage são copiados preservando os caminhos; URLs assinadas gravadas no banco são trocadas por endpoints estáveis da API.
- O Supabase fica só em leitura durante a janela de garantia depois do cutover.

## Consequências

- O schema da NODU pode corrigir a modelagem do legado (tipos, catálogos duplicados), desde que a carga leve cada dado existente para o novo lugar.
- A extração fiel do schema e das funções de produção é pré-requisito (milestone M01).

## Status

Proposta (13/12/2026).
