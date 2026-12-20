/**
 * Contratos dos métodos cadastrados e criação de produtos por empresa.
 *
 * @module product-methods.e2e-spec
 * @author presencia.com.br
 */
import { CreateProductMethodService } from '@/application/products/create-product-method.service.js';
import { CreateProductService } from '@/application/products/create-product.service.js';
import { UpdateProductMethodService } from '@/application/products/update-product-method.service.js';
import { PrismaUnitOfWork } from '@/infrastructure/persistence/prisma-unit-of-work.js';
import { startApp, type StartedApp } from './support/app.js';
import { resetDatabase } from './support/database.js';
import { OTHER_WORKSPACE_ID, TEST_WORKSPACE_ID } from './support/memberships.js';
import { tokenFor } from './support/tokens.js';

describe('cadastros do catálogo', () => {
    let app: StartedApp;
    const owner = tokenFor('owner');
    beforeAll(async () => {
        app = await startApp();
    });
    beforeEach(async () => {
        await resetDatabase(app.prisma);
    });
    afterAll(async () => {
        await app.app.close();
    });
    it('empresa nasce vazia e permite cadastrar método e produto sem preço', async () => {
        const methods = await app
            .http()
            .get('/api/v1/product-methods')
            .set('Authorization', owner)
            .expect(200);
        expect(methods.body).toEqual({ methods: [] });
        expect(
            (await app.http().get('/api/v1/products').set('Authorization', owner).expect(200)).body,
        ).toEqual({ products: [] });
        await app
            .http()
            .post('/api/v1/product-methods')
            .set('Authorization', owner)
            .send({ code: 'consultoria', name: 'Consultoria' })
            .expect(201);
        const created = await app
            .http()
            .post('/api/v1/products')
            .set('Authorization', owner)
            .send({
                code: 'diagnostico',
                name: 'Diagnóstico',
                method: 'consultoria',
                kind: 'one_time',
                sortOrder: 10,
            })
            .expect(201);
        expect(created.body).toMatchObject({
            method: 'consultoria',
            priceCents: null,
            active: true,
            version: 0,
        });
    });
    it('método de outra empresa e método inativo não permitem produto novo', async () => {
        const other = tokenFor('owner', { id: OTHER_WORKSPACE_ID, name: 'Outra empresa' });
        await app
            .http()
            .post('/api/v1/product-methods')
            .set('Authorization', other)
            .send({ code: 'consultoria', name: 'Consultoria' })
            .expect(201);
        const product = {
            code: 'diagnostico',
            name: 'Diagnóstico',
            method: 'consultoria',
            kind: 'one_time',
            sortOrder: 0,
        };
        await app
            .http()
            .post('/api/v1/products')
            .set('Authorization', owner)
            .send(product)
            .expect(422);
        await app
            .http()
            .post('/api/v1/product-methods')
            .set('Authorization', owner)
            .send({ code: 'consultoria', name: 'Consultoria' })
            .expect(201);
        await app
            .http()
            .patch('/api/v1/product-methods/consultoria')
            .set('Authorization', owner)
            .send({ active: false })
            .expect(200);
        await app
            .http()
            .post('/api/v1/products')
            .set('Authorization', owner)
            .send(product)
            .expect(422);
    });
    it('preserva o contrato de preço, histórico e restore de produto novo', async () => {
        await app
            .http()
            .post('/api/v1/product-methods')
            .set('Authorization', owner)
            .send({ code: 'consultoria', name: 'Consultoria' })
            .expect(201);
        const metadata = {
            code: 'auditoria_tecnica',
            name: 'Auditoria técnica',
            method: 'consultoria',
            kind: 'one_time',
            sortOrder: 3,
        };
        await app
            .http()
            .post('/api/v1/products')
            .set('Authorization', owner)
            .send(metadata)
            .expect(201);
        await app
            .http()
            .patch('/api/v1/products/auditoria_tecnica')
            .set('Authorization', owner)
            .send({ priceCents: 12345, active: false, version: 0 })
            .expect(200);
        const history = await app
            .http()
            .get('/api/v1/config-versions/product:auditoria_tecnica')
            .set('Authorization', owner)
            .expect(200);
        const versions = (history.body as { versions: { version: number; value: unknown }[] })
            .versions;
        expect(versions.find(entry => entry.version === 1)?.value).toEqual({
            priceCents: 12345,
            active: false,
        });
        await app
            .http()
            .post('/api/v1/config-versions/product:auditoria_tecnica/0/restore')
            .set('Authorization', owner)
            .send({ version: 1 })
            .expect(200);
        const products = await app
            .http()
            .get('/api/v1/products')
            .set('Authorization', owner)
            .expect(200);
        expect(products.body).toMatchObject({
            products: [{ ...metadata, priceCents: null, active: true, version: 2 }],
        });
        expect(await app.prisma.auditLog.count({ where: { entity: 'product' } })).toBe(3);
    });
    it('códigos duplicados, schemas, método ausente e código imutável têm erros distintos', async () => {
        const create = () =>
            app
                .http()
                .post('/api/v1/product-methods')
                .set('Authorization', owner)
                .send({ code: 'custom', name: 'Método' });
        await create().expect(201);
        expect((await create().expect(409)).body).toMatchObject({ code: 'CONFLICT' });
        await app
            .http()
            .patch('/api/v1/product-methods/custom')
            .set('Authorization', owner)
            .send({ code: 'renamed' })
            .expect(400);
        await app
            .http()
            .patch('/api/v1/product-methods/missing')
            .set('Authorization', owner)
            .send({ name: 'Novo' })
            .expect(404);
        const product = {
            code: 'custom',
            name: 'Produto',
            method: 'custom',
            kind: 'monthly',
            sortOrder: 0,
        };
        await app
            .http()
            .post('/api/v1/products')
            .set('Authorization', owner)
            .send({ ...product, code: 'has-hyphen' })
            .expect(400);
        await app
            .http()
            .post('/api/v1/products')
            .set('Authorization', owner)
            .send(product)
            .expect(201);
        await app
            .http()
            .post('/api/v1/products')
            .set('Authorization', owner)
            .send(product)
            .expect(409);
        await app
            .http()
            .patch('/api/v1/product-methods/custom')
            .set('Authorization', owner)
            .send({ name: 'Renomeado', active: false })
            .expect(200);
        expect(
            (
                await app
                    .http()
                    .get('/api/v1/product-methods')
                    .set('Authorization', owner)
                    .expect(200)
            ).body,
        ).toMatchObject({ methods: [{ code: 'custom', name: 'Renomeado', active: false }] });
        expect(await app.prisma.auditLog.count({ where: { entity: 'product_method' } })).toBe(2);
    });
    it('FK composta e falha da auditoria preservam isolamento e rollback', async () => {
        const other = tokenFor('owner', { id: OTHER_WORKSPACE_ID, name: 'Outra' });
        await app
            .http()
            .post('/api/v1/product-methods')
            .set('Authorization', other)
            .send({ code: 'exclusive', name: 'Exclusivo' })
            .expect(201);
        await expect(
            app.prisma.product.create({
                data: {
                    workspaceId: TEST_WORKSPACE_ID,
                    code: 'bad',
                    name: 'Inválido',
                    method: 'exclusive',
                    kind: 'one_time',
                    sortOrder: 0,
                },
            }),
        ).rejects.toMatchObject({ code: 'P2003' });
        const failed = new PrismaUnitOfWork(app.prisma, () => ({
            append: () => Promise.reject(new Error('Falha de auditoria')),
            latest: () => Promise.resolve([]),
        }));
        await expect(
            new CreateProductMethodService(failed).execute(TEST_WORKSPACE_ID, 'unused', {
                code: 'rollback',
                name: 'Rollback',
            }),
        ).rejects.toThrow('Falha de auditoria');
        expect(
            await app.prisma.productMethod.count({ where: { workspaceId: TEST_WORKSPACE_ID } }),
        ).toBe(0);
        await app
            .http()
            .post('/api/v1/product-methods')
            .set('Authorization', owner)
            .send({ code: 'local', name: 'Local' })
            .expect(201);
        await expect(
            new CreateProductService(failed).execute(TEST_WORKSPACE_ID, 'unused', {
                code: 'rollback',
                name: 'Rollback',
                method: 'local',
                kind: 'one_time',
                sortOrder: 0,
            }),
        ).rejects.toThrow('Falha de auditoria');
        expect(await app.prisma.product.count()).toBe(0);
        await expect(
            new UpdateProductMethodService(failed).execute(TEST_WORKSPACE_ID, 'unused', 'local', {
                active: false,
            }),
        ).rejects.toThrow('Falha de auditoria');
        expect(
            await app.prisma.productMethod.findFirst({
                where: { workspaceId: TEST_WORKSPACE_ID, code: 'local' },
            }),
        ).toMatchObject({ name: 'Local', active: true });
    });
});
