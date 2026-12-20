/**
 * Teste de integração de migrations com o PostgreSQL.
 *
 * @module migrations.e2e-spec
 * @author presencia.com.br
 */

import { AppModule } from '@/app.module.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Test, type TestingModule } from '@nestjs/testing';
import { OTHER_WS, WS } from '@test/support/workspaces.js';
import { readFileSync } from 'node:fs';
import { resetDatabase } from './support/database.js';

describe('repositórios de configurações', () => {
    let moduleRef: TestingModule;
    let prisma: PrismaService;

    beforeAll(async () => {
        moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        await moduleRef.init();
        prisma = moduleRef.get(PrismaService);
    });

    beforeEach(async () => {
        await resetDatabase(prisma);
        await prisma.productMethod.createMany({
            data: ['pulso', 'prova', 'avulso'].map(code => ({ workspaceId: WS, code, name: code })),
        });
    });

    afterAll(async () => {
        await moduleRef.close();
    });

    it('migra métodos usados por empresa preservando produtos e sem popular empresa vazia', async () => {
        await prisma.$transaction(async db => {
            await db.$executeRawUnsafe(
                'ALTER TABLE products DROP CONSTRAINT products_workspace_id_method_fkey',
            );
            await db.$executeRawUnsafe('DROP TABLE product_methods');
            await db.$executeRawUnsafe(
                `CREATE TYPE "ProductMethod" AS ENUM ('pulso','prova','avulso')`,
            );
            await db.$executeRawUnsafe(
                'ALTER TABLE products ALTER COLUMN method TYPE "ProductMethod" USING method::"ProductMethod"',
            );
            await db.$executeRawUnsafe(
                `INSERT INTO products (workspace_id,code,name,method,kind,sort_order,price_cents,version) VALUES ('${WS}','existing','Existente','prova','monthly',7,1234,3)`,
            );
            const sql = readFileSync(
                'prisma/migrations/20261222140000_product_methods/migration.sql',
                'utf8',
            );
            for (const statement of sql
                .split(';')
                .map(s => s.trim())
                .filter(Boolean))
                await db.$executeRawUnsafe(statement);
            expect(
                await db.productMethod.findMany({
                    where: { workspaceId: WS },
                    select: { code: true, name: true },
                }),
            ).toEqual([{ code: 'prova', name: 'prova' }]);
            expect(await db.productMethod.count({ where: { workspaceId: OTHER_WS } })).toBe(0);
            expect(
                await db.product.findFirst({ where: { workspaceId: WS, code: 'existing' } }),
            ).toMatchObject({ method: 'prova', priceCents: 1234n, version: 3, sortOrder: 7 });
        });
    });
});
