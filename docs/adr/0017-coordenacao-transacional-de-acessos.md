# 0017: Coordenação transacional de acessos

Status: aceita

## Contexto

Eventos distintos da mesma identidade podiam consultar o ledger antes do commit concorrente e aplicar estado antigo após uma revogação. O primeiro login também pode criar perfil antes do webhook.

## Decisão

A unidade de trabalho adquire um advisory lock transacional PostgreSQL por empresa e identidade antes de qualquer leitura ou escrita. A chave inclui namespace e uma tupla JSON sem ambiguidades. Colisões do hash apenas serializam recursos adicionais. O lock existe sem perfil e dura até commit ou rollback. Aplicação de eventos e provisionamento completo usam o mesmo recurso; operações internas reutilizam a transação, sem adquirir outra conexão.

O recurso é adquirido antes de locks de linhas. Cada operação adquire uma única identidade. Escritores de perfil já existentes mantêm controle otimista por updatedAt; não passam a adquirir este lock depois de locks de linhas. A retenção mantém seu contrato de preservar o último evento. Nenhum mutex em memória ou retry novo é usado.

## Consequências

Entregas concorrentes aguardam a transação anterior e releem o ledger em READ COMMITTED. Registro idempotente, auditoria e perfil continuam atômicos. O limite transacional existente continua aplicável. RecordLogin somente registra auditoria de acesso e não altera ativação de perfil.
