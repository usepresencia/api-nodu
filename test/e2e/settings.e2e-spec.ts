/**
 * Teste e2e das configurações da empresa e da marca no `/me`.
 *
 * @module settings.e2e-spec
 * @author presencia.com.br
 */
import { startApp, type StartedApp } from './support/app.js';
import { resetDatabase } from './support/database.js';
import {
    OTHER_WORKSPACE_ID,
    TEST_WORKSPACE_ID,
    TEST_WORKSPACE_NAME,
} from './support/memberships.js';
import { tokenFor } from './support/tokens.js';

describe('Rotas /config', () => {
    let app: StartedApp['app'];
    let prisma: StartedApp['prisma'];
    let http: StartedApp['http'];
    const owner = tokenFor('owner');

    beforeAll(async () => {
        ({ app, prisma, http } = await startApp());
    });

    beforeEach(async () => {
        await resetDatabase(prisma);
    });

    afterAll(async () => {
        await app.close();
    });

    const putBrand = (token: string, value: unknown, version: number) =>
        http().put('/api/v1/config/brand').set('Authorization', token).send({ value, version });

    it('sem nada gravado devolve o padrão, com a marca do nome do token e versão 0', async () => {
        const res = await http().get('/api/v1/config').set('Authorization', owner).expect(200);
        const body = res.body as Record<
            string,
            { value: unknown; version: number; isDefault: boolean }
        >;
        expect(body.brand).toEqual({
            value: { agency: TEST_WORKSPACE_NAME, contact: '' },
            version: 0,
            isDefault: true,
        });
        expect(body.business_hours).toEqual({
            value: { start: '08:00', end: '18:00' },
            version: 0,
            isDefault: true,
        });
        expect(body.publication_checklist?.isDefault).toBe(true);
        expect(body.publication_checklist?.version).toBe(0);
        expect(body.publication_checklist?.value).toHaveLength(0);
    });

    it('proprietário grava a marca (versão 1) e o histórico mostra as versões 1 e 0', async () => {
        const value = { agency: 'Aurora Digital', contact: 'Ana' };
        const res = await putBrand(owner, value, 0).expect(200);
        expect(res.body).toEqual({ value, version: 1 });
        const read = await http().get('/api/v1/config').set('Authorization', owner).expect(200);
        expect((read.body as { brand: unknown }).brand).toEqual({
            value,
            version: 1,
            isDefault: false,
        });

        const history = await http()
            .get('/api/v1/config-versions/config:brand')
            .set('Authorization', owner)
            .expect(200);
        const versions = (history.body as { versions: { version: number; value: unknown }[] })
            .versions;
        expect(versions.map(v => [v.version, v.value])).toEqual([
            [1, value],
            [0, { agency: TEST_WORKSPACE_NAME, contact: '' }],
        ]);

        const row = await prisma.setting.findFirstOrThrow({ where: { key: 'brand' } });
        const audit = await prisma.auditLog.findFirstOrThrow({ where: { entity: 'config' } });
        expect(audit).toMatchObject({ entityId: row.id, workspaceId: TEST_WORKSPACE_ID });
    });

    it('vendas e estratégia recebem 403 no PUT; vendas lê', async () => {
        for (const role of ['sales', 'strategy'] as const) {
            const res = await putBrand(tokenFor(role), { agency: 'Outra', contact: '' }, 0).expect(
                403,
            );
            expect(res.body).toMatchObject({ code: 'FORBIDDEN' });
        }
        await http().get('/api/v1/config').set('Authorization', tokenFor('sales')).expect(200);
        expect(await prisma.setting.count()).toBe(0);
    });

    it('quem não é proprietário recebe 403 ao restaurar marca, produto e regra, e nada é gravado', async () => {
        await putBrand(owner, { agency: 'Aurora Digital', contact: '' }, 0).expect(200);
        const rules = await http().get('/api/v1/deadline-rules').set('Authorization', owner);
        const ruleId = (rules.body as { rules: { id: string }[] }).rules[0]?.id;
        const subjects = ['config:brand', 'product:visao', `deadline_rule:${ruleId}`];
        const before = {
            settings: await prisma.setting.findMany(),
            products: await prisma.product.findMany({ orderBy: { code: 'asc' } }),
            rules: await prisma.deadlineRule.findMany({ orderBy: { id: 'asc' } }),
        };
        for (const role of ['sales', 'strategy', 'performance'] as const) {
            for (const subject of subjects) {
                const res = await http()
                    .post(`/api/v1/config-versions/${subject}/0/restore`)
                    .set('Authorization', tokenFor(role))
                    .send({ version: 1 })
                    .expect(403);
                expect(res.body).toMatchObject({ code: 'FORBIDDEN' });
            }
        }
        expect(await prisma.settingVersion.count()).toBe(1);
        expect(
            await prisma.auditLog.count({
                where: { entity: { in: ['config', 'product', 'deadline_rule'] } },
            }),
        ).toBe(1);
        expect(await prisma.setting.findMany()).toEqual(before.settings);
        expect(await prisma.product.findMany({ orderBy: { code: 'asc' } })).toEqual(
            before.products,
        );
        expect(await prisma.deadlineRule.findMany({ orderBy: { id: 'asc' } })).toEqual(
            before.rules,
        );
    });

    it('quem não é proprietário recebe 403 antes de 400 ou 404, sem saber se o assunto existe', async () => {
        const sales = tokenFor('sales');
        const restore = (path: string, body: object) =>
            http().post(`/api/v1/config-versions/${path}`).set('Authorization', sales).send(body);
        await restore('config:brand/1e0/restore', { version: 0 }).expect(403);
        await restore('config:brand/0/restore', { version: 'x' }).expect(403);
        await restore('config:meta_semana/0/restore', { version: 0 }).expect(403);
        await restore('product:nao_existe/0/restore', { version: 0 }).expect(403);
        await restore('qualquer-coisa/0/restore', { version: 0 }).expect(403);
        expect(await prisma.settingVersion.count()).toBe(0);
    });

    it('assunto desconhecido responde 404 no histórico e na restauração', async () => {
        await http()
            .get('/api/v1/config-versions/config:meta_semana')
            .set('Authorization', owner)
            .expect(404);
        await http()
            .post('/api/v1/config-versions/config:meta_semana/0/restore')
            .set('Authorization', owner)
            .send({ version: 0 })
            .expect(404);
    });

    it('versão da URL em notação científica responde 400', async () => {
        await putBrand(owner, { agency: 'Aurora Digital', contact: '' }, 0).expect(200);
        await http()
            .post('/api/v1/config-versions/config:brand/1e0/restore')
            .set('Authorization', owner)
            .send({ version: 1 })
            .expect(400);
        expect(await prisma.settingVersion.count()).toBe(1);
    });

    it('primeira gravação concorrente da mesma chave: um 200 e um 409, nunca 500', async () => {
        const statuses = await Promise.all([
            putBrand(owner, { agency: 'Primeira', contact: '' }, 0),
            putBrand(owner, { agency: 'Segunda', contact: '' }, 0),
        ]).then(responses => responses.map(res => res.status).sort());
        expect(statuses).toEqual([200, 409]);
        expect(await prisma.settingVersion.count()).toBe(1);
        expect(await prisma.setting.count()).toBe(1);
    });

    it('chave fora do registro responde 404', async () => {
        const res = await http()
            .put('/api/v1/config/tema')
            .set('Authorization', owner)
            .send({ value: 'escuro', version: 0 })
            .expect(404);
        expect(res.body).toMatchObject({ code: 'NOT_FOUND' });
    });

    it('valor fora do formato responde 400 VALIDATION_ERROR', async () => {
        const res = await putBrand(owner, { agency: 'A', contact: '' }, 0).expect(400);
        expect(res.body).toMatchObject({ code: 'VALIDATION_ERROR' });
    });

    it('o checklist chega como texto e é gravado já lido', async () => {
        const res = await http()
            .put('/api/v1/config/publication_checklist')
            .set('Authorization', owner)
            .send({ text: 'dominio | Domínio apontado e site no ar\nRevisão final', version: 0 })
            .expect(200);
        expect(res.body).toEqual({
            value: [
                { id: 'dominio', name: 'Domínio apontado e site no ar' },
                { id: 'revisao_final', name: 'Revisão final' },
            ],
            version: 1,
        });
    });

    it('checklist que troca o código de um item responde 422 VALUE_INVALID', async () => {
        await http()
            .put('/api/v1/config/publication_checklist')
            .set('Authorization', owner)
            .send({ text: 'dominio | Domínio apontado e site no ar', version: 0 })
            .expect(200);
        const res = await http()
            .put('/api/v1/config/publication_checklist')
            .set('Authorization', owner)
            .send({ text: 'outro | Domínio apontado e site no ar', version: 1 })
            .expect(422);
        expect(res.body).toMatchObject({ code: 'VALUE_INVALID' });
        expect(await prisma.setting.count()).toBe(1);
    });

    it('restaurar uma versão do checklist que troca o código de um item responde 422', async () => {
        const putChecklist = (text: string, version: number) =>
            http()
                .put('/api/v1/config/publication_checklist')
                .set('Authorization', owner)
                .send({ text, version })
                .expect(200);
        await putChecklist('a | X', 0);
        await putChecklist('b | Y', 1);
        await putChecklist('c | X', 2);
        const res = await http()
            .post('/api/v1/config-versions/config:publication_checklist/1/restore')
            .set('Authorization', owner)
            .send({ version: 3 })
            .expect(422);
        expect(res.body).toMatchObject({ code: 'VALUE_INVALID' });
        expect(await prisma.settingVersion.count()).toBe(3);
        expect(
            await prisma.setting.findFirstOrThrow({ where: { key: 'publication_checklist' } }),
        ).toMatchObject({ value: [{ id: 'c', name: 'X' }], version: 3 });
    });

    it('checklist enviado como valor, sem texto, responde 400', async () => {
        await http()
            .put('/api/v1/config/publication_checklist')
            .set('Authorization', owner)
            .send({ value: [{ id: 'x', name: 'X' }], version: 0 })
            .expect(400);
    });

    it('restaurar o padrão da marca volta a acompanhar o nome da empresa no token', async () => {
        await putBrand(owner, { agency: 'Aurora Digital', contact: 'Ana' }, 0).expect(200);
        await http()
            .post('/api/v1/config-versions/config:brand/0/restore')
            .set('Authorization', owner)
            .send({ version: 1 })
            .expect(200);

        const renamed = tokenFor('owner', { id: TEST_WORKSPACE_ID, name: 'Agência Renomeada' });
        const res = await http().get('/api/v1/config').set('Authorization', renamed).expect(200);
        expect((res.body as { brand: unknown }).brand).toEqual({
            value: { agency: 'Agência Renomeada', contact: '' },
            version: 2,
            isDefault: true,
        });
        expect(await prisma.setting.findFirstOrThrow({ where: { key: 'brand' } })).toMatchObject({
            value: null,
            version: 2,
        });

        await putBrand(renamed, { agency: 'Depois', contact: '' }, 2).expect(200);
    });

    it('PUT com versão velha responde 409', async () => {
        await putBrand(owner, { agency: 'Primeira', contact: '' }, 0).expect(200);
        const res = await putBrand(owner, { agency: 'Segunda', contact: '' }, 0).expect(409);
        expect(res.body).toMatchObject({ code: 'CONFLICT' });
    });

    it('a empresa B não enxerga a marca gravada na A', async () => {
        await putBrand(owner, { agency: 'Marca da A', contact: '' }, 0).expect(200);
        const ownerB = tokenFor('owner', { id: OTHER_WORKSPACE_ID, name: 'Empresa B' });
        const res = await http().get('/api/v1/config').set('Authorization', ownerB).expect(200);
        expect((res.body as { brand: unknown }).brand).toEqual({
            value: { agency: 'Empresa B', contact: '' },
            version: 0,
            isDefault: true,
        });
        const history = await http()
            .get('/api/v1/config-versions/config:brand')
            .set('Authorization', ownerB)
            .expect(200);
        expect((history.body as { versions: unknown[] }).versions).toHaveLength(1);
    });

    it('GET /me traz a marca da empresa atual', async () => {
        const before = await http().get('/api/v1/me').set('Authorization', owner).expect(200);
        expect((before.body as { brand: unknown }).brand).toEqual({
            agency: TEST_WORKSPACE_NAME,
            contact: '',
        });
        await putBrand(owner, { agency: 'Aurora Digital', contact: 'Ana' }, 0).expect(200);
        const after = await http().get('/api/v1/me').set('Authorization', owner).expect(200);
        expect((after.body as { brand: unknown }).brand).toEqual({
            agency: 'Aurora Digital',
            contact: 'Ana',
        });
    });
});
