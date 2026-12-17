-- Configurações por empresa, versões, produtos, feriados da empresa e regras de prazo, com as sementes
-- dos produtos e das regras iniciais para as empresas que já têm perfis.

-- CreateEnum
CREATE TYPE "ProductMethod" AS ENUM ('pulso', 'prova', 'avulso');

-- CreateEnum
CREATE TYPE "ProductKind" AS ENUM ('one_time', 'monthly');

-- CreateEnum
CREATE TYPE "DeadlineUnit" AS ENUM ('business_hours', 'business_days', 'calendar_days');

-- CreateTable
CREATE TABLE "config" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "workspace_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "version" INTEGER NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "updated_by" UUID NOT NULL,

    CONSTRAINT "config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "config_versions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "workspace_id" UUID NOT NULL,
    "subject" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "value" JSONB,
    "restored_from" INTEGER,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "config_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "workspace_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "method" "ProductMethod" NOT NULL,
    "kind" "ProductKind" NOT NULL,
    "price_cents" BIGINT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "holidays" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "workspace_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "name" TEXT NOT NULL,
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "holidays_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deadline_rules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "workspace_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "offset" INTEGER NOT NULL,
    "unit" "DeadlineUnit" NOT NULL,
    "role" "Role" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 0,
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deadline_rules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "config_workspace_id_key_key" ON "config"("workspace_id", "key");

-- CreateIndex
CREATE INDEX "config_versions_workspace_id_subject_version_idx" ON "config_versions"("workspace_id", "subject", "version" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "config_versions_workspace_id_subject_version_key" ON "config_versions"("workspace_id", "subject", "version");

-- CreateIndex
CREATE UNIQUE INDEX "products_workspace_id_code_key" ON "products"("workspace_id", "code");

-- CreateIndex
CREATE INDEX "holidays_workspace_id_date_idx" ON "holidays"("workspace_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "holidays_workspace_id_date_key" ON "holidays"("workspace_id", "date") WHERE (archived_at IS NULL);

-- CreateIndex
CREATE INDEX "deadline_rules_workspace_id_created_at_idx" ON "deadline_rules"("workspace_id", "created_at");

-- AddCheck
ALTER TABLE "products" ADD CONSTRAINT "products_price_cents_check" CHECK ("price_cents" >= 0);

-- AddCheck
ALTER TABLE "deadline_rules" ADD CONSTRAINT "deadline_rules_offset_check" CHECK ("offset" > 0);

-- Sementes (iguais a PRODUCT_CATALOG e DEADLINE_EVENTS; o e2e settings-repositories confere)

INSERT INTO "products" ("workspace_id", "code", "name", "method", "kind", "sort_order")
SELECT w."workspace_id", c."code", c."name", c."method"::"ProductMethod", c."kind"::"ProductKind", c."sort_order"
FROM (SELECT DISTINCT "workspace_id" FROM "profiles") w
CROSS JOIN (VALUES
    ('visao', 'Visão', 'pulso', 'monthly', 10),
    ('tracao', 'Tração', 'pulso', 'monthly', 20),
    ('escala', 'Escala', 'pulso', 'monthly', 30),
    ('landing', 'Landing Page', 'avulso', 'one_time', 40),
    ('site', 'Site', 'avulso', 'one_time', 50),
    ('prova_diagnostico', 'Diagnóstico', 'prova', 'one_time', 60),
    ('prova_sprint', 'Sprint de Oferta e VSL', 'prova', 'one_time', 70),
    ('prova_gestao', 'Gestão e Escala', 'prova', 'monthly', 80),
    ('prova_criacao', 'Criação do produto', 'prova', 'one_time', 90)
) AS c("code", "name", "method", "kind", "sort_order")
ON CONFLICT ("workspace_id", "code") DO NOTHING;

INSERT INTO "deadline_rules" ("workspace_id", "name", "event", "offset", "unit", "role")
SELECT w."workspace_id", r."name", r."event", r."offset", r."unit"::"DeadlineUnit", r."role"::"Role"
FROM (SELECT DISTINCT "workspace_id" FROM "profiles") w
CROSS JOIN (VALUES
    ('Passagem nova sem atendimento', 'handoff_new', 2, 'business_hours', 'strategy'),
    ('Campanha parada', 'campaign_stalled', 1, 'business_hours', 'performance')
) AS r("name", "event", "offset", "unit", "role")
WHERE NOT EXISTS (SELECT 1 FROM "deadline_rules" d WHERE d."workspace_id" = w."workspace_id");
