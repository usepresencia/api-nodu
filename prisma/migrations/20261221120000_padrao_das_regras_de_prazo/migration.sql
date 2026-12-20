-- AlterTable
ALTER TABLE "deadline_rules" ADD COLUMN "default_value" JSONB;

-- Preenchimento (o e2e settings-repositories confere com seedDefaults)

UPDATE "deadline_rules"
SET "default_value" = jsonb_build_object(
    'name', "name",
    'offset', "offset",
    'unit', "unit",
    'role', "role",
    'active', "active"
);

ALTER TABLE "deadline_rules" ALTER COLUMN "default_value" SET NOT NULL;
