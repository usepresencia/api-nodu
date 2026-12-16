-- Cada linha passa a pertencer a uma empresa (workspace). Não há dados a preservar (decisão do dono):
-- a migração falha se alguma das tabelas tiver linhas, em vez de inventar uma empresa para elas.
DO $$
DECLARE
    tabela text;
    total bigint;
BEGIN
    FOREACH tabela IN ARRAY ARRAY['profiles', 'audit_log', 'access_log', 'access_events_applied'] LOOP
        EXECUTE format('SELECT count(*) FROM %I', tabela) INTO total;
        IF total > 0 THEN
            RAISE EXCEPTION 'A tabela % tem % linha(s). Esta migração não preserva dados: esvazie as tabelas ou recrie o banco antes de aplicá-la.', tabela, total;
        END IF;
    END LOOP;
END
$$;

-- DropIndex
DROP INDEX "profiles_auth_sub_key";
DROP INDEX "profiles_email_key";
DROP INDEX "profiles_firebase_uid_key";
DROP INDEX "audit_log_created_at_idx";
DROP INDEX "access_log_occurred_at_idx";

-- AlterTable
ALTER TABLE "profiles" ADD COLUMN "workspace_id" UUID NOT NULL;
ALTER TABLE "audit_log" ADD COLUMN "workspace_id" UUID NOT NULL;
ALTER TABLE "access_log" ADD COLUMN "workspace_id" UUID NOT NULL;
ALTER TABLE "access_events_applied" ADD COLUMN "workspace_id" UUID NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "profiles_workspace_id_auth_sub_key" ON "profiles"("workspace_id", "auth_sub");
CREATE UNIQUE INDEX "profiles_workspace_id_firebase_uid_key" ON "profiles"("workspace_id", "firebase_uid");
CREATE UNIQUE INDEX "profiles_workspace_id_email_key" ON "profiles"("workspace_id", "email");
CREATE INDEX "audit_log_workspace_id_created_at_idx" ON "audit_log"("workspace_id", "created_at");
CREATE INDEX "access_log_workspace_id_occurred_at_idx" ON "access_log"("workspace_id", "occurred_at");
