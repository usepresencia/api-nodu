-- Índice para o DELETE do prune dos eventos aplicados, que filtra por occurred_at em todas as empresas.

-- CreateIndex
CREATE INDEX "access_events_applied_occurred_at_idx" ON "access_events_applied"("occurred_at");

