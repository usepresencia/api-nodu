CREATE TABLE "product_methods" (
 "id" UUID NOT NULL DEFAULT gen_random_uuid(), "workspace_id" UUID NOT NULL,
 "code" TEXT NOT NULL, "name" TEXT NOT NULL, "active" BOOLEAN NOT NULL DEFAULT true,
 CONSTRAINT "product_methods_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "product_methods_workspace_id_code_key" ON "product_methods"("workspace_id", "code");
INSERT INTO "product_methods" ("workspace_id", "code", "name")
SELECT DISTINCT "workspace_id", "method"::text, "method"::text FROM "products";
-- nodu:destrutiva-aprovada método passa a cadastro por empresa preservando códigos existentes
ALTER TABLE "products" ALTER COLUMN "method" TYPE TEXT USING "method"::text;
-- nodu:destrutiva-aprovada enum substituído pelo cadastro preservando os produtos existentes
DROP TYPE "ProductMethod";
ALTER TABLE "products" ADD CONSTRAINT "products_workspace_id_method_fkey" FOREIGN KEY ("workspace_id", "method") REFERENCES "product_methods"("workspace_id", "code") ON DELETE RESTRICT ON UPDATE RESTRICT;
