/**
 * Matriz HTTP de autorização dos recursos versionados e dos cadastros novos.
 *
 * @module versioned-access.e2e-spec
 * @author presencia.com.br
 */
import {
    VERSIONED_RESOURCES,
    type VersionedResources,
} from '@/application/versions/versioned-subject.js';
import { ROLES } from '@/domain/access/role.js';
import { startApp, type StartedApp } from './support/app.js';
import { resetDatabase } from './support/database.js';
import { tokenFor } from './support/tokens.js';

describe('autorização versionada HTTP', () => {
    let app: StartedApp;
    const owner = tokenFor('owner');
    beforeAll(async () => {
        app = await startApp();
    });
    beforeEach(async () => {
        await resetDatabase(app.prisma);
    });
    afterEach(() => {
        vi.restoreAllMocks();
    });
    afterAll(async () => {
        await app.app.close();
    });
    it('todos os papéis passam pelo guard nas escritas, históricos e restores dos três recursos', async () => {
        await app
            .http()
            .post('/api/v1/product-methods')
            .set('Authorization', owner)
            .send({ code: 'custom', name: 'Personalizado' })
            .expect(201);
        await app
            .http()
            .post('/api/v1/products')
            .set('Authorization', owner)
            .send({
                code: 'custom',
                name: 'Personalizado',
                method: 'custom',
                kind: 'one_time',
                sortOrder: 0,
            })
            .expect(201);
        const rule = await app
            .http()
            .post('/api/v1/deadline-rules')
            .set('Authorization', owner)
            .send({
                name: 'Lembrete',
                event: 'handoff_new',
                offset: 1,
                unit: 'business_hours',
                role: 'sales',
            })
            .expect(201);
        const id = (rule.body as { id: string }).id;
        const routes = [
            { path: '/config/brand', method: 'put', subject: 'config:brand' },
            {
                path: '/config/publication_checklist',
                method: 'put',
                subject: 'config:publication_checklist',
            },
            { path: '/products/custom', method: 'patch', subject: 'product:custom' },
            { path: `/deadline-rules/${id}`, method: 'patch', subject: `deadline_rule:${id}` },
        ] as const;
        for (const role of ROLES)
            for (const route of routes) {
                const token = tokenFor(role);
                await app
                    .http()
                    [route.method](`/api/v1${route.path}`)
                    .set('Authorization', token)
                    .send({})
                    .expect(role === 'owner' ? 400 : 403);
                await app
                    .http()
                    .get(`/api/v1/config-versions/${route.subject}`)
                    .set('Authorization', token)
                    .expect(role === 'owner' ? 200 : 403);
                await app
                    .http()
                    .post(`/api/v1/config-versions/${route.subject}/0/restore`)
                    .set('Authorization', token)
                    .send({})
                    .expect(role === 'owner' ? 400 : 403);
            }
    });
    it('writes, histórico e restore seguem writers variável do recurso, incluindo papel que não é owner', async () => {
        const resources = app.app.get<VersionedResources>(VERSIONED_RESOURCES);
        vi.spyOn(resources.config!, 'writers').mockReturnValue(['sales']);
        const sales = tokenFor('sales');
        await app
            .http()
            .put('/api/v1/config/brand')
            .set('Authorization', sales)
            .send({ value: { agency: 'Aurora', contact: '' }, version: 0 })
            .expect(200);
        await app
            .http()
            .get('/api/v1/config-versions/config:brand')
            .set('Authorization', sales)
            .expect(200);
        await app
            .http()
            .post('/api/v1/config-versions/config:brand/0/restore')
            .set('Authorization', sales)
            .send({ version: 1 })
            .expect(200);
        for (const path of ['/config/brand', '/config/publication_checklist'])
            await app.http().put(`/api/v1${path}`).set('Authorization', owner).send({}).expect(403);
        await app
            .http()
            .get('/api/v1/config-versions/config:brand')
            .set('Authorization', owner)
            .expect(403);
    });
    it('cadastros não versionados continuam exclusivos de owner e sujeito inválido não vaza existência', async () => {
        for (const role of ROLES) {
            const token = tokenFor(role);
            for (const path of ['/product-methods', '/products', '/deadline-rules'])
                await app
                    .http()
                    .post(`/api/v1${path}`)
                    .set('Authorization', token)
                    .send({})
                    .expect(role === 'owner' ? 400 : 403);
            await app
                .http()
                .patch('/api/v1/product-methods/missing')
                .set('Authorization', token)
                .send({ name: 'Nome' })
                .expect(role === 'owner' ? 404 : 403);
            await app
                .http()
                .get('/api/v1/config-versions/invalid')
                .set('Authorization', token)
                .expect(role === 'owner' ? 404 : 403);
        }
    });
});
