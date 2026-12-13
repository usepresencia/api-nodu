# 0002. Registro mestre de requisitos na api-nodu

## Contexto

O `convencoes.md` (seção 13.2) exige IDs contínuos por produto (`RF-001`, `RN-001`, `RNF-001`) e deixa em aberto onde fica o registro mestre, sugerindo `docs/requisitos.md` em cada repositório. A NODU tem dois repositórios para um mesmo produto, e os mesmos requisitos são atendidos ora pela API, ora pelo web, ora pelos dois.

## Decisão

- O registro mestre fica em `api-nodu/docs/requisitos.md`, único para o produto.
- O `web-nodu/docs/requisitos.md` só aponta para o registro mestre.
- Cada requisito lista as issues que o atendem, nas duas repos.
- Um número usado nunca é reaproveitado; requisito removido continua na tabela marcado como removido.

## Consequências

- Uma única sequência de IDs para a NODU, sem colisão entre as repos.
- Mudanças de requisito pedidas pelo web são feitas por PR na api-nodu.

## Status

Proposta (13/12/2026). Fecha o item 2 da seção 14 do `convencoes.md` quando aceita.
