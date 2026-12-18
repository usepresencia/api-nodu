/**
 * Teste de integração do repositório de product com o PostgreSQL.
 *
 * @module product-repository.e2e-spec
 * @author presencia.com.br
 */
import { seedProductFixtures } from '@test/support/seed-catalog-fixtures.js';

import { AppModule } from '@/app.module.js';
import {
    type IProductRepository,
    PRODUCT_REPOSITORY,
} from '@/domain/repositories/product.repository.interface.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Test, type TestingModule } from '@nestjs/testing';
import { PRODUCT_CATALOG } from '@test/support/catalog-fixtures.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';
import { resetDatabase } from './support/database.js';

/** Comandos de uma migração depois do marcador, um por vez. */

describe('repositório de produtos', () => {
    let moduleRef: TestingModule;
    let prisma: PrismaService;
    let products: IProductRepository;

    beforeAll(async () => {
        moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        await moduleRef.init();
        prisma = moduleRef.get(PrismaService);
        products = moduleRef.get(PRODUCT_REPOSITORY);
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

    describe('produtos', () => {
        it('semeia duas vezes e fica com os 9 do catálogo, sem preço e em uso', async () => {
            await seedProductFixtures(products, WS);
            await seedProductFixtures(products, WS);

            const list = await products.list(WS);
            expect(list).toHaveLength(9);
            expect(list.map(p => p.code)).toEqual(PRODUCT_CATALOG.map(p => p.code));
            expect(list.every(p => p.priceCents === null && p.active && p.version === 0)).toBe(
                true,
            );
        });

        it('grava preço em centavos e em uso, e não enxerga produto de outra empresa', async () => {
            await seedProductFixtures(products, WS);
            const visao = (await products.findByCode(WS, 'visao'))!;
            await products.save(WS, {
                ...visao,
                priceCents: 99_999_999_999,
                active: false,
                version: 1,
            });

            expect(await products.findByCode(WS, 'visao')).toEqual({
                ...visao,
                priceCents: 99_999_999_999,
                active: false,
                version: 1,
            });
            expect(await products.findByCode(OTHER_WS, 'visao')).toBeNull();
            expect(await products.list(OTHER_WS)).toEqual([]);
        });

        it('recusa preço negativo gravado direto no banco', async () => {
            await seedProductFixtures(products, WS);
            await expect(
                prisma.$executeRaw`UPDATE products SET price_cents = -1 WHERE workspace_id = ${WS}::uuid AND code = 'visao'`,
            ).rejects.toThrow(/products_price_cents_check/);
        });
    });
});
