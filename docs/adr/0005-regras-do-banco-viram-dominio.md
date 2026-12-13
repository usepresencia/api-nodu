# 0005. Regras de negócio do banco legado viram domínio na API

## Contexto

No legado, várias regras vivem no Postgres: funções `SECURITY DEFINER`, gatilhos e políticas RLS. Exemplos: regra do balde, limite de 9 ações, regra do segundo não, trava da meta do Teste de Aval, venda fechada imutável, ata assinada imutável, dupla conferência do contrato, visibilidade por papel e as 29 funções `portal_*`. Pelo `convencoes.md` (seção 3.2), o domínio não conhece banco e as regras ficam em entidades, objetos de valor e políticas.

## Decisão

- Cada regra encontrada em função, gatilho ou política do legado vira entidade, objeto de valor, política (`*.policy.ts`) ou caso de uso na api-nodu, com teste que cita o requisito.
- A autorização por papel, painel e cliente, hoje feita por RLS, vira guard e política explícita na API.
- O banco da NODU guarda só integridade (chaves, unicidade, `NOT NULL`), não regra de negócio.

## Consequências

- Nenhuma regra pode sumir em silêncio no cutover: o retrato do banco de produção (M01) lista cada função, gatilho e política, e cada uma é ligada a um requisito.
- Mais código e testes na API, e regras visíveis e testáveis fora do banco.

## Status

Aceita (13/12/2026).
