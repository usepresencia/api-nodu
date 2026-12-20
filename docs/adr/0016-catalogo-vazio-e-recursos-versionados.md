# 0016: Catálogo vazio e acesso aos recursos versionados

## Contexto

O produto atende empresas com catálogos próprios. A semente da ADR 0013 introduzia produtos, métodos, checklist e regras de prazo da Presencia em cada empresa. As rotas versionadas também autorizavam em camadas diferentes. A revisão M01.8 aprovou empresa vazia, métodos como cadastro e um único ponto de autorização.

## Decisão

Login e webhook criam somente o perfil e sua auditoria. Produtos, métodos, checklist e regras de prazo começam vazios. Marca usa o nome da empresa e contato vazio; calendário nacional e expediente genéricos continuam disponíveis. Dados da Presencia entram somente na carga M11. Dados existentes permanecem intactos.

Métodos são registros da empresa com UUID, código imutável, nome e situação. `Product.method` continua sendo o código em texto. A chave estrangeira `(workspace_id, method)` referencia `(workspace_id, code)` de `product_methods`, sem exclusão física. A migração converte o enum e cria métodos apenas dos códigos efetivamente usados por produtos existentes em cada empresa. Produtos novos nascem com preço nulo, ativos e versão zero. Metadados ficam fora do histórico de preço e uso.

A apresentação autoriza escritas e histórico versionados por guard compartilhado, com assunto declarado explicitamente por metadados da rota. `assertCanWrite` usa os escritores do recurso registrado. Casos de uso não repetem autorização. O guard cobre configurações, inclusive PUT do checklist, produtos, regras de prazo, histórico e restore. Cadastros não versionados continuam com `RequireRoles('owner')`. Assunto inválido mantém 403 para quem não pode escrever antes de expor sua existência.

Configurações usam registro de esquema, padrão, escritores e ganchos opcionais para ler entrada e validar transições. Checklist vazio representa `[]`, inclusive na restauração da versão zero; códigos de itens existentes permanecem estáveis. Esquema inválido responde `VALIDATION_ERROR` 400; regra semântica inválida responde `VALUE_INVALID` 422. Cada domínio define seus erros.

A biblioteca de dias úteis e o selo de prazo da RN-015 a RN-017 permanecem como entrega de domínio. Clientes e prazos da M03 serão consumidores de `today`, `nextBusinessDay`, `businessDaysBetween`, `mondayOfWeek` e do selo, cujos identificadores passam a inglês e rótulos permanecem em português.

## Consequências

Empresas vazias cadastram seus métodos e produtos pelas rotas documentadas em [cadastros M01.8](../contratos/m01-8-cadastros.md). Criações e alterações de métodos são auditadas na unidade de trabalho; a criação de produto trava o método da empresa para impedir concorrência com sua desativação. O histórico anterior e os restores de preço e uso continuam válidos.

O frontend deve tratar estado vazio e os dois códigos de validação. Fixtures de testes inserem catálogos explicitamente. O calendário é provido por módulo próprio, e os casos de uso devolvem exemplos de vencimento completos.

## Status

Aceita. Substitui somente a decisão de semente automática da ADR 0013. As demais decisões daquela ADR permanecem válidas.
