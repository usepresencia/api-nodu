# 0013. Configurações por empresa e cadastros

## Contexto

O legado guardava configurações em valores soltos e fixos no código: marca padrão "Presencia", checklist de publicação, expediente, feriados semeados só para 2026 e 2027, preços e prazos dentro de SQL. Com a NODU multiempresa (ADR 0012), cada empresa precisa editar o que é escolha sua, com histórico e sem perder o que já foi gravado. O M01.6 entrega isso e a biblioteca de dias úteis (RN-015 a RN-017). Os requisitos são RF-019, RF-020, RF-021 e RN-014.

## Decisão

- **Configurações em chave e valor por empresa.** A tabela `config` guarda `(workspace_id, key)` com `value jsonb`. O formato de cada chave é validado no código (zod), num registro único de chaves (`brand`, `publication_checklist`, `business_hours`) que define esquema, padrão e papéis que gravam. Chave nova é uma entrada nesse registro, sem tabela nova. `value` nulo significa "usar o padrão". Nenhum repositório apaga (RN-038): restaurar a versão 0 de uma chave de `config` grava nulo na linha. Produto e regra de prazo gravam na linha o padrão do recurso (o produto sem preço e em uso; a regra, o seu `default_value`). Nos três casos o histórico guarda a versão nova com `value` nulo e `restored_from = 0`.
- **Histórico em `config_versions`.** Os assuntos são `config:<key>`, `product:<code>` e `deadline_rule:<uuid>`. A versão 0 é o padrão e não é gravada. Restaurar a versão N grava uma versão nova com `restored_from = N`, sem apagar as posteriores, então a própria restauração pode ser desfeita. A gravação recebe a versão que a tela leu, e versão diferente da atual vira 409 (conflito). Toda gravação cria a versão seguinte na mesma transação da mudança e da auditoria (ADR 0011).
- **Feriados.** Os nacionais são calculados no código: os fixos, mais Sexta-feira Santa e Corpus Christi a partir da Páscoa, para qualquer ano (acaba o problema de 2028). Os municipais são cadastrados por empresa, com arquivamento (sem versão e sem exclusão).
- **O que é escolha da empresa vira cadastro; o comportamento fica num catálogo do código.** As regras de prazo (RF-020) são cadastráveis, e cada uma aponta para um evento do catálogo do código (`handoff_new`, `campaign_stalled`), com `default_value` por regra. As estratégias do Comercial viram cadastro, com modelo de lead (negócio local ou infoproduto), no marco do Comercial. A `weekly_goal {a,b}` sai das configurações.
- **Dinheiro em centavos inteiros.** `price_cents bigint` no banco e `priceCents` na API, nunca negativo, com vazio permitido. A conversão para reais (`toCents` e `toReal`) fica só na borda do web-nodu.
- **Biblioteca de dias úteis só na API.** O `BusinessCalendar` (fuso de São Paulo, expediente da chave `business_hours`, feriados nacionais e da empresa) existe apenas na api-nodu. O web-nodu recebe datas já calculadas (por exemplo `exampleDueAt`) e não reimplementa a regra.
- **Marca padrão.** O padrão da marca é o nome da empresa vindo do login central (claim `tenantName`), com contato vazio. Isso substitui a RN-014 antiga ("Presencia" e "Lucas"). Restaurar a versão 0 da marca volta a acompanhar o nome do login, em vez de congelar o nome do dia.

## Consequências

- A semente de produtos (preço vazio, em uso) roda quando a empresa ganha o primeiro perfil e numa migração para as empresas existentes. Os preços reais da Presencia chegam com a carga do legado (api#10).
- Mudança de produto vale para os próximos clientes e relatórios (RN-012); nada recalcula o que já existe.
- O histórico nunca perde versão, ao custo de crescer a cada gravação.
- Nova regra de prazo com evento novo exige código (o catálogo), mas não migração de dados.
- Os valores gravados em `config` não têm tipo no banco; a integridade depende do registro de chaves no código.

## Status

Aceita (17/12/2026).
