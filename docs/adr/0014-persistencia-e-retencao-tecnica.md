# 0014: Persistência e retenção técnica

## Contexto

A RN-038 e a ADR 0011 preservam registros de negócio e auditoria. O livro técnico `access_events_applied` precisa de retenção sem perder o último evento de cada pessoa e empresa. O registro de acessos usa deduplicação independente da unidade de trabalho.

## Decisão

A única exceção de exclusão física é `accessEventApplied.deleteMany` no repositório de eventos, para limpeza técnica. O prune seleciona e trava candidatos anteriores ao corte que possuem sucessor, ordenado por instante e event_id no desempate, e remove os ids via Prisma na mesma transação do caso de uso. SQL cru de exclusão e `$executeRawUnsafe` permanecem proibidos em toda a persistência pelo teste RN-038.

O access_log mantém transação própria: tenta advisory lock não bloqueante por registro idêntico, consulta a janela de deduplicação e insere somente sem registro recente. A unidade de trabalho não inclui esse repositório.

Fábricas centrais geram providers públicos e repositórios transacionais. Perfis renovam o estado persistido apenas depois do commit; a fábrica de auditoria continua substituível nos testes. Locks de linha usam lista fixa de tabelas e atualizações conferem a empresa.

## Consequências

Registros de negócio continuam sem exclusão física. A limpeza técnica exige uma seleção adicional e materializa os ids candidatos; falhas da transação desfazem a limpeza. Logs de acesso seguem com deduplicação e locks independentes.

## Status

Aceita.
