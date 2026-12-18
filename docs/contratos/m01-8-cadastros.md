# Contratos dos cadastros M01.8

Todas as rotas abaixo usam `/api/v1`, exigem autenticação e operam exclusivamente na empresa do token. Leitura aceita qualquer papel. Criação de métodos e produtos e alteração de método exigem `owner`. Não há exclusão física. Empresas novas começam sem métodos, produtos, checklist ou regras de prazo.

`code` tem 1 a 40 caracteres: letra minúscula inicial, seguida de letras minúsculas, números ou `_` (`^[a-z][a-z0-9_]*$`). Código é estável e imutável. `name` é aparado e tem 2 a 80 caracteres. Códigos são únicos por empresa e podem repetir em empresas diferentes.

| Operação | Entrada | Resposta |
| --- | --- | --- |
| GET `/product-methods` | Nenhuma | 200 `{ methods: [{ id, code, name, active }] }`, ordenado por código, inclui inativos |
| POST `/product-methods` | `{ code, name }` | 201 `{ id, code, name, active: true }` |
| PATCH `/product-methods/:code` | `{ name?, active? }`, ao menos um campo | 200 `{ id, code, name, active }` |
| POST `/products` | `{ code, name, method, kind, sortOrder }` | 201 produto descrito abaixo |
| GET `/products` | Nenhuma | 200 `{ products: [...] }`, inclui inativos, ordenado por `sortOrder` e código |
| PATCH `/products/:code` | `{ priceCents, active, version }` | 200 produto com a nova versão |

`method` é o código de um método ativo cadastrado na mesma empresa. `kind` é `one_time` ou `monthly`; `sortOrder` é inteiro de 0 a 2147483647. Campos desconhecidos são rejeitados nos cadastros novos. Métodos inativos continuam nos produtos existentes e no GET; não aceitam novos produtos. Código, nome, método, tipo e ordem são metadados fixados na criação, sem edição neste lote.

Produto: `{ code, name, method, kind, priceCents, active, sortOrder, version }`. A criação devolve `priceCents: null`, `active: true`, `version: 0`. Valores de preço continuam inteiros de 0 a 99999999999 centavos, ou nulo. Atualizar preço/uso gera auditoria e versão, com conflito otimista pelo campo `version`. A criação é auditada e não cria versão histórica de metadados.

GET `/config-versions/product:<code>` e POST `/config-versions/product:<code>/<version>/restore` preservam seus contratos; restore recebe `{ version: <versão atual> }` e responde `{ version: <nova versão> }`. Restaurar versão zero repõe preço nulo e produto ativo, preservando metadados. Histórico, PATCH e restore são autorizados pelos mesmos escritores do recurso. Configurações e regras de prazo seguem a mesma política.

| Condição | HTTP | Código |
| --- | --- | --- |
| Esquema inválido, campo desconhecido, alteração de código | 400 | `VALIDATION_ERROR` |
| Código de método ou produto já usado na empresa | 409 | `CONFLICT` |
| Método ausente ao alterar | 404 | `NOT_FOUND` |
| Método ausente, de outra empresa ou inativo ao criar produto | 422 | `VALUE_INVALID` |
| Papel sem permissão | 403 | `FORBIDDEN` |
| Versão de preço/uso desatualizada | 409 | `CONFLICT` |

`SETTING_INVALID` foi substituído por `VALUE_INVALID` para regras semânticas. Erros de formato de configurações respondem 400 `VALIDATION_ERROR`. PUT `/config/publication_checklist` continua recebendo `{ text, version }`; texto vazio ou em branco grava `[]`. Restore zero volta ao checklist vazio. Trocar código de item existente mantendo o nome responde 422 `VALUE_INVALID` na edição e no restore. Marca padrão usa nome da empresa e contato vazio; expediente padrão é 08:00 a 18:00.

Criação de produto/método e alteração de método fazem persistência e auditoria na mesma transação. A migração preserva produtos, preços e históricos existentes, criando métodos apenas a partir de códigos usados. Nenhuma nova empresa recebe catálogo da Presencia, reservado à carga M11.
