# 0001. Reescrita completa do ERP legado como NODU

## Contexto

O ERP da Presencia (`luizantoniotrx/erp-presencia`) está em produção com clientes reais. Ele é um monólito Next.js 16 em JavaScript sobre Supabase (Postgres, Auth, RLS e Storage), hospedado na Vercel, com cerca de 26 mil linhas, 78 migrações SQL e 396 testes. Foi escrito sem os padrões do ecossistema: não segue a separação API e web, não usa o login central, mistura regra de negócio em funções, gatilhos e políticas RLS do Postgres e tem código duplicado.

O `convencoes.md` da NODU pede um par de repositórios por produto (`api-<produto>` em NestJS com DDD e Prisma, `web-<produto>` em Next.js como BFF), login pelo `auth.web.presencia.com.br` e o ferramental do Kontal. A estratégia de migração do legado estava em aberto (seção 14, item 3).

## Decisão

- O ERP é reescrito por completo nos repositórios `usepresencia/api-nodu` e `usepresencia/web-nodu`, seguindo o `convencoes.md`.
- A produção só troca do legado para a NODU quando toda a reescrita estiver pronta (cutover único, sem convivência por módulo).
- O repositório legado, a Vercel e o Supabase de produção não são alterados durante a reescrita.
- O comportamento do legado em produção é a referência; divergências com a especificação do legado são levadas ao dono antes de mudar uma regra.
- O trabalho segue 11 milestones (M01 a M11), da fundação ao cutover, com requisitos numerados no registro mestre.

## Consequências

- Nenhum valor chega ao usuário antes do cutover; o legado continua recebendo só correções urgentes.
- Mudanças no legado durante a reescrita precisam ser replicadas na NODU (o levantamento em `docs/legado` é a base de comparação).
- O cutover exige carga completa dos dados, dos arquivos do Storage e das contas, com ensaio e roteiro de volta atrás (milestone M11).
- Toda regra hoje em funções, gatilhos e RLS do Postgres precisa virar domínio explícito na API (ADR 0005).

## Status

Aceita (13/12/2026).
