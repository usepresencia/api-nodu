/**
 * Teste e2e dos produtos e preços da empresa.
 *
 * @module products.e2e-spec
 * @author presencia.com.br
 */
import { ProductMethodPrismaRepository } from '@/infrastructure/persistence/product-method.prisma.repository.js';
import { ProductPrismaRepository } from '@/infrastructure/persistence/product.prisma.repository.js';
import { seedProductFixtures } from '@test/support/seed-catalog-fixtures.js';
import { startApp, type StartedApp } from './support/app.js';
import { resetDatabase } from './support/database.js';
import { OTHER_WORKSPACE_ID, TEST_WORKSPACE_ID } from './support/memberships.js';
import { tokenFor } from './support/tokens.js';

type ProductBody = { code: string; priceCents: number | null; active: boolean; version: number };

describe('Rotas /products', () => {
    let app: StartedApp['app'];
    let prisma: StartedApp['prisma'];
    let http: StartedApp['http'];
    const owner = tokenFor('owner');

    beforeAll(async () => {
        ({ app, prisma, http } = await startApp());
    });

    beforeEach(async () => {
        await resetDatabase(prisma);
        for (const workspaceId of [TEST_WORKSPACE_ID, OTHER_WORKSPACE_ID])
            await seedProductFixtures(
                new ProductPrismaRepository(prisma),
                workspaceId,
                new ProductMethodPrismaRepository(prisma),
            );
    });

    afterAll(async () => {
        await app.close();
    });

    const list = async (token = owner) =>
        (
            (await http().get('/api/v1/products').set('Authorization', token).expect(200)).body as {
                products: ProductBody[];
            }
        ).products;

    const patch = (code: string, body: object, token = owner) =>
        http().patch(`/api/v1/products/${code}`).set('Authorization', token).send(body);

    it('lista os produtos cadastrados explicitamente, sem preço e em uso', async () => {
        const products = await list();
        expect(products.map(p => p.code)).toEqual([
            'visao',
            'tracao',
            'escala',
            'landing',
            'site',
            'prova_diagnostico',
            'prova_sprint',
            'prova_gestao',
            'prova_criacao',
        ]);
        expect(products[0]).toEqual({
            code: 'visao',
            name: 'Visão',
            method: 'pulso',
            kind: 'monthly',
            priceCents: null,
            active: true,
            sortOrder: 10,
            version: 0,
        });
        expect(products.every(p => p.priceCents === null && p.active)).toBe(true);
    });

    it('vendas e estratégia leem a lista, mas recebem 403 no PATCH', async () => {
        for (const role of ['sales', 'strategy'] as const) {
            await list(tokenFor(role));
            const res = await patch(
                'visao',
                { priceCents: 100, active: true, version: 0 },
                tokenFor(role),
            ).expect(403);
            expect(res.body).toMatchObject({ code: 'FORBIDDEN' });
        }
        expect(await prisma.settingVersion.count()).toBe(0);
    });

    it('proprietário grava o preço: devolve o produto na versão 1 e audita', async () => {
        await list();
        const res = await patch('visao', { priceCents: 99700, active: true, version: 0 }).expect(
            200,
        );
        expect(res.body).toMatchObject({
            code: 'visao',
            priceCents: 99700,
            active: true,
            version: 1,
        });
        expect((await list())[0]).toMatchObject({ priceCents: 99700, version: 1 });
        const row = await prisma.product.findFirstOrThrow({
            where: { workspaceId: TEST_WORKSPACE_ID, code: 'visao' },
        });
        expect(row.priceCents).toBe(99700n);
        const audit = await prisma.auditLog.findFirstOrThrow({ where: { entity: 'product' } });
        expect(audit).toMatchObject({ entityId: row.id, workspaceId: TEST_WORKSPACE_ID });
    });

    it('preço nulo é aceito (200)', async () => {
        await list();
        const res = await patch('visao', { priceCents: null, active: false, version: 0 }).expect(
            200,
        );
        expect(res.body).toMatchObject({ priceCents: null, active: false });
    });

    it.each([
        ['negativo', -1],
        ['não inteiro', 99.5],
        ['texto', '99700'],
        ['acima do limite', 100_000_000_000],
    ])('preço %s responde 400', async (_name, priceCents) => {
        await list();
        await patch('visao', { priceCents, active: true, version: 0 }).expect(400);
        expect((await list())[0]).toMatchObject({ priceCents: null, version: 0 });
    });

    it('código inexistente responde 404', async () => {
        await list();
        const res = await patch('nada', { priceCents: 100, active: true, version: 0 }).expect(404);
        expect(res.body).toMatchObject({ code: 'NOT_FOUND' });
    });

    it('PATCH com versão velha responde 409', async () => {
        await list();
        await patch('visao', { priceCents: 100, active: true, version: 0 }).expect(200);
        await patch('visao', { priceCents: 200, active: true, version: 0 }).expect(409);
    });

    it('a empresa B tem os seus produtos e não mexe nos da A', async () => {
        await list();
        await patch('visao', { priceCents: 99700, active: true, version: 0 }).expect(200);
        const ownerB = tokenFor('owner', { id: OTHER_WORKSPACE_ID, name: 'Empresa B' });
        const productsB = await list(ownerB);
        expect(productsB).toHaveLength(9);
        expect(productsB[0]).toMatchObject({ priceCents: null, version: 0 });
        await prisma.product.deleteMany({
            where: { workspaceId: OTHER_WORKSPACE_ID, code: 'site' },
        });
        await patch('site', { priceCents: 1, active: true, version: 0 }, ownerB).expect(404);
        await patch('visao', { priceCents: 5, active: true, version: 0 }, ownerB).expect(200);
        expect((await list())[0]).toMatchObject({ priceCents: 99700, version: 1 });
    });

    it('restaurar a versão 0 volta ao preço nulo e em uso, sem apagar o produto', async () => {
        await list();
        await patch('visao', { priceCents: 99700, active: false, version: 0 }).expect(200);
        await http()
            .post('/api/v1/config-versions/product:visao/0/restore')
            .set('Authorization', owner)
            .send({ version: 1 })
            .expect(200);
        expect((await list())[0]).toMatchObject({ priceCents: null, active: true, version: 2 });
        const history = await http()
            .get('/api/v1/config-versions/product:visao')
            .set('Authorization', owner)
            .expect(200);
        expect(
            (history.body as { versions: { version: number }[] }).versions.map(v => v.version),
        ).toEqual([2, 1, 0]);
    });

    it('restaurar uma versão com preço devolve o preço daquela versão', async () => {
        await list();
        await patch('visao', { priceCents: 99700, active: true, version: 0 }).expect(200);
        await patch('visao', { priceCents: 150000, active: true, version: 1 }).expect(200);
        await http()
            .post('/api/v1/config-versions/product:visao/1/restore')
            .set('Authorization', owner)
            .send({ version: 2 })
            .expect(200);
        expect((await list())[0]).toMatchObject({ priceCents: 99700, version: 3 });
    });
});
