-- CreateIndex
CREATE INDEX "access_log_workspace_id_profile_id_occurred_at_idx" ON "access_log"("workspace_id", "profile_id", "occurred_at");

-- CreateIndex
CREATE INDEX "audit_log_workspace_id_id_idx" ON "audit_log"("workspace_id", "id" DESC);
