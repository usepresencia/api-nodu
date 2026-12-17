/**
 * Teste e2e dos produtos e preços da empresa.
 *
 * @module products.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { configureApp } from '@/app.setup.js';
import type { Role } from '@/domain/access/role.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { resetDatabase } from './support/database.js';
import { TEST_WORKSPACE_ID, TEST_WORKSPACE_NAME } from './support/memberships.js';
import { testIssuer } from './support/test-issuer.js';

const OTHER_WORKSPACE_ID = '9c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e5f';

type ProductBody = { code: string; priceCents: number | null; active: boolean; version: number };

/** Token de quem tem o papel na empresa informada (a de teste, se omitida). */
const tokenOf = (
    role: Role,
    workspace: { id: string; name: string } = { id: TEST_WORKSPACE_ID, name: TEST_WORKSPACE_NAME },
) =>
    `Bearer ${testIssuer.sign({
        sub: `sub-${role}-${workspace.id}`,
        firebase_uid: `fb-${role}-${workspace.id}`,
        firebase_project: 'demo-nodu',
        email: `${role}@${workspace.id}.com`,
        tenant: workspace.id,
        tenantName: workspace.name,
        noduMemberships: [{ companyId: workspace.id, role, name: workspace.name }],
        email_verified: true,
        name: `Pessoa ${role}`,
    })}`;

describe('Rotas /products', () => {
    let app: NestExpressApplication;
    let prisma: PrismaService;
    const http = () => request(app.getHttpServer());
    const owner = tokenOf('owner');

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        app = moduleRef.createNestApplication<NestExpressApplication>();
        configureApp(app);
        await app.init();
        prisma = app.get(PrismaService);
    });

    beforeEach(async () => {
        await resetDatabase(prisma);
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

    it('o primeiro login numa empresa nova já devolve os 9 produtos, sem preço e em uso', async () => {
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
            await list(tokenOf(role));
            const res = await patch(
                'visao',
                { priceCents: 100, active: true, version: 0 },
                tokenOf(role),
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
        const row = await prisma.product.findFirstOrThrow({ where: { code: 'visao' } });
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
        const ownerB = tokenOf('owner', { id: OTHER_WORKSPACE_ID, name: 'Empresa B' });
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
