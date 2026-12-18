/**
 * Testes do recurso versionado dos produtos.
 *
 * @module product-resource.spec
 * @author presencia.com.br
 */
import { PRODUCT_RESOURCE } from '@/application/products/product-resource.js';
import type { TransactionalRepositories } from '@/domain/repositories/unit-of-work.interface.js';
import { InMemoryProductRepository } from '@test/support/in-memory-product.repository.js';
import { seedProductFixtures } from '@test/support/seed-catalog-fixtures.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-17T12:00:00.000Z');
const visao = { kind: 'product', code: 'visao' } as const;

async function setup() {
    const products = new InMemoryProductRepository();
    await seedProductFixtures(products, WS);
    const repos = { products } as unknown as TransactionalRepositories;
    return { products, repos };
}

describe('PRODUCT_RESOURCE', () => {
    it('só o proprietário grava', () => {
        expect(PRODUCT_RESOURCE.writers(visao)).toEqual(['owner']);
    });

    it('o produto semeado existe na empresa, sem preço e em uso', async () => {
        const { repos } = await setup();
        expect(await PRODUCT_RESOURCE.current(repos, WS, visao)).toEqual({
            version: 0,
            value: { priceCents: null, active: true },
        });
    });

    it('produto inexistente ou de outra empresa não existe', async () => {
        const { repos } = await setup();
        expect(
            await PRODUCT_RESOURCE.current(repos, WS, { kind: 'product', code: 'x' }),
        ).toBeNull();
        expect(await PRODUCT_RESOURCE.current(repos, OTHER_WS, visao)).toBeNull();
    });

    it('o padrão é sem preço e em uso', async () => {
        const { repos } = await setup();
        expect(
            await PRODUCT_RESOURCE.defaultValue(repos, WS, visao, { workspaceName: 'A' }),
        ).toEqual({ priceCents: null, active: true });
    });

    it('grava preço, uso e versão na linha e audita como atualização com o id do produto', async () => {
        const { repos, products } = await setup();
        const before = await products.findByCode(WS, 'visao');
        const { audit: entry } = await PRODUCT_RESOURCE.write(
            repos,
            WS,
            visao,
            { priceCents: 99700, active: false },
            'owner-1',
            1,
            now,
        );
        expect(await products.findByCode(WS, 'visao')).toMatchObject({
            priceCents: 99700,
            active: false,
            version: 1,
        });
        expect(entry).toMatchObject({
            actorId: 'owner-1',
            origin: 'user',
            entity: 'product',
            entityId: before?.id,
            action: 'update',
            before: { code: 'visao', name: before?.name, priceCents: null, active: true },
            after: { code: 'visao', name: before?.name, priceCents: 99700, active: false },
        });
    });

    it('valor nulo grava o padrão na linha, sem apagar o produto', async () => {
        const { repos, products } = await setup();
        await PRODUCT_RESOURCE.write(
            repos,
            WS,
            visao,
            { priceCents: 500, active: false },
            'o',
            1,
            now,
        );
        await PRODUCT_RESOURCE.write(repos, WS, visao, null, 'o', 2, now);
        expect(await products.findByCode(WS, 'visao')).toMatchObject({
            priceCents: null,
            active: true,
            version: 2,
        });
    });

    it.each([
        ['negativo', { priceCents: -1, active: true }],
        ['decimal', { priceCents: 99.5, active: true }],
        ['texto', { priceCents: '99700', active: true }],
        ['acima do limite', { priceCents: 100_000_000_000, active: true }],
        ['sem uso', { priceCents: 1 }],
        ['campo a mais', { priceCents: 1, active: true, name: 'x' }],
    ])('valor %s é recusado com VALIDATION_ERROR, sem gravar', async (_name, value) => {
        const { repos, products } = await setup();
        await expect(
            PRODUCT_RESOURCE.write(repos, WS, visao, value, 'o', 1, now),
        ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
        expect(await products.findByCode(WS, 'visao')).toMatchObject({ version: 0 });
    });
});
