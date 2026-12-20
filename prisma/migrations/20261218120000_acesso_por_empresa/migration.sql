-- O acesso só aponta para perfil da mesma empresa, e o controle de ordem dos eventos passa a ser indexado por empresa.
-- Só altera a estrutura; não depende de linhas existentes.

-- DropForeignKey
ALTER TABLE "access_log" DROP CONSTRAINT "access_log_profile_id_fkey";

-- DropIndex
DROP INDEX "access_events_applied_identity_id_occurred_at_idx";

-- CreateIndex
CREATE UNIQUE INDEX "profiles_workspace_id_id_key" ON "profiles"("workspace_id", "id");

-- CreateIndex
CREATE INDEX "access_events_applied_workspace_id_identity_id_occurred_at_idx" ON "access_events_applied"("workspace_id", "identity_id", "occurred_at");

-- AddForeignKey
ALTER TABLE "access_log" ADD CONSTRAINT "access_log_workspace_id_profile_id_fkey" FOREIGN KEY ("workspace_id", "profile_id") REFERENCES "profiles"("workspace_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

