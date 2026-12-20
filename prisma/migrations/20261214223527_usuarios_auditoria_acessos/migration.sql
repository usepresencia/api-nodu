-- CreateEnum
CREATE TYPE "AuditOrigin" AS ENUM ('user', 'client_link', 'cron', 'integration');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('insert', 'update');

-- CreateEnum
CREATE TYPE "AccessKind" AS ENUM ('login', 'portal');

-- CreateEnum
CREATE TYPE "AccessWho" AS ENUM ('team', 'client');

-- AlterTable
ALTER TABLE "profiles" ALTER COLUMN "auth_sub" DROP NOT NULL;

-- CreateTable
CREATE TABLE "audit_log" (
    "id" BIGSERIAL NOT NULL,
    "actor_id" UUID,
    "origin" "AuditOrigin" NOT NULL,
    "entity" TEXT NOT NULL,
    "entity_id" UUID NOT NULL,
    "action" "AuditAction" NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "access_log" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "kind" "AccessKind" NOT NULL,
    "who" "AccessWho" NOT NULL,
    "profile_id" UUID,
    "city" TEXT,
    "region" TEXT,
    "country" TEXT,
    "device" TEXT NOT NULL,
    "ip_prefix" TEXT,

    CONSTRAINT "access_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "audit_log_created_at_idx" ON "audit_log"("created_at");

-- CreateIndex
CREATE INDEX "access_log_occurred_at_idx" ON "access_log"("occurred_at");

-- AddForeignKey
ALTER TABLE "access_log" ADD CONSTRAINT "access_log_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- RN-034: tabelas somente inserção; o gatilho de linha não dispara em TRUNCATE.
CREATE FUNCTION refuse_change() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'Tabela somente inserção: %', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_log_append_only BEFORE UPDATE OR DELETE ON "audit_log"
    FOR EACH ROW EXECUTE FUNCTION refuse_change();

CREATE TRIGGER access_log_append_only BEFORE UPDATE OR DELETE ON "access_log"
    FOR EACH ROW EXECUTE FUNCTION refuse_change();
