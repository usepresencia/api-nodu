/**
 * Teste e2e do isolamento entre empresas: nenhuma rota vê ou altera dados de outra empresa.
 *
 * @module tenant-isolation.e2e-spec
 * @author presencia.com.br
 */
import { startApp, type StartedApp } from './support/app.js';
import { resetDatabase } from './support/database.js';
import { OTHER_WORKSPACE_ID, TEST_WORKSPACE_ID } from './support/memberships.js';
import { tokenFor } from './support/tokens.js';

describe('Isolamento entre empresas', () => {
    let app: StartedApp['app'];
    let prisma: StartedApp['prisma'];
    let http: StartedApp['http'];
    const ownerA = tokenFor(
        'owner',
        { id: TEST_WORKSPACE_ID, name: 'Empresa A' },
        { sub: 'sub-a', email: 'dono-a@x.com' },
    );
    const ownerB = tokenFor(
        'owner',
        { id: OTHER_WORKSPACE_ID, name: 'Empresa B' },
        { sub: 'sub-b', email: 'dono-b@x.com' },
    );
    const meOf = async (token: string) =>
        (await http().get('/api/v1/me').set('Authorization', token).expect(200)).body as {
            id: string;
        };

    beforeAll(async () => {
        ({ app, prisma, http } = await startApp());
    });

    beforeEach(async () => {
        await resetDatabase(prisma);
    });

    afterAll(async () => {
        await app.close();
    });

    it('a lista de usuários e o total de ativos mostram só a empresa atual', async () => {
        await meOf(ownerA);
        await meOf(ownerB);
        const res = await http().get('/api/v1/users').set('Authorization', ownerA).expect(200);
        const body = res.body as { users: { email: string }[]; activeCount: number };
        expect(body.users.map(u => u.email)).toEqual(['dono-a@x.com']);
        expect(body.activeCount).toBe(1);
    });

    it('as linhas gravadas levam a empresa do token', async () => {
        await meOf(ownerA);
        await meOf(ownerB);
        await http()
            .post('/api/v1/accesses')
            .set('Authorization', ownerA)
            .send({ userAgent: 'Mozilla/5.0 Chrome/120.0' })
            .expect(204);
        const profiles = await prisma.profile.findMany();
        expect(profiles.map(p => [p.email, p.workspaceId]).sort()).toEqual([
            ['dono-a@x.com', TEST_WORKSPACE_ID],
            ['dono-b@x.com', OTHER_WORKSPACE_ID],
        ]);
        expect((await prisma.accessLog.findMany()).map(r => r.workspaceId)).toEqual([
            TEST_WORKSPACE_ID,
        ]);
        expect((await prisma.auditLog.findMany()).map(r => r.workspaceId).sort()).toEqual([
            TEST_WORKSPACE_ID,
            OTHER_WORKSPACE_ID,
        ]);
    });

    it('a auditoria e os acessos de uma empresa não aparecem na outra', async () => {
        const a = await meOf(ownerA);
        await meOf(ownerB);
        await http()
            .post('/api/v1/accesses')
            .set('Authorization', ownerB)
            .send({ userAgent: 'Mozilla/5.0 Chrome/120.0' })
            .expect(204);
        const changes = await http()
            .get('/api/v1/audit/changes')
            .set('Authorization', ownerA)
            .expect(200);
        expect((changes.body as { entityId: string }[]).map(c => c.entityId)).toEqual([a.id]);
        const accesses = await http()
            .get('/api/v1/audit/accesses')
            .set('Authorization', ownerA)
            .expect(200);
        expect(accesses.body).toEqual([]);
        const accessesB = await http()
            .get('/api/v1/audit/accesses')
            .set('Authorization', ownerB)
            .expect(200);
        expect((accessesB.body as unknown[]).length).toBe(1);
    });

    it('os nomes de perfis de outra empresa não são devolvidos', async () => {
        const a = await meOf(ownerA);
        const b = await meOf(ownerB);
        const res = await http()
            .get(`/api/v1/profiles/names?ids=${a.id},${b.id}`)
            .set('Authorization', ownerA)
            .expect(200);
        expect((res.body as { id: string }[]).map(p => p.id)).toEqual([a.id]);
    });

    it('PATCH e arquivar com id da outra empresa dão 404 e não alteram nada', async () => {
        await meOf(ownerA);
        const b = await meOf(ownerB);
        await http()
            .patch(`/api/v1/users/${b.id}`)
            .set('Authorization', ownerA)
            .send({ roles: ['sales'], hiddenScreens: [] })
            .expect(404);
        await http().post(`/api/v1/users/${b.id}/archive`).set('Authorization', ownerA).expect(404);
        const row = await prisma.profile.findUniqueOrThrow({ where: { id: b.id } });
        expect(row.roles).toEqual(['owner']);
        expect(row.archivedAt).toBeNull();
    });

    it('restaurar com id arquivado da outra empresa dá 404 e o perfil continua arquivado', async () => {
        await meOf(ownerA);
        const b = await meOf(ownerB);
        const archivedAt = new Date('2026-12-10T12:00:00.000Z');
        await prisma.profile.update({ where: { id: b.id }, data: { archivedAt } });
        await http().post(`/api/v1/users/${b.id}/restore`).set('Authorization', ownerA).expect(404);
        const row = await prisma.profile.findUniqueOrThrow({ where: { id: b.id } });
        expect(row.archivedAt).toEqual(archivedAt);
    });

    it('o mesmo e-mail em duas empresas cria dois perfis independentes', async () => {
        const inA = tokenFor(
            'owner',
            { id: TEST_WORKSPACE_ID, name: 'Empresa A' },
            { sub: 'sub-x', email: 'mesmo@x.com' },
        );
        const inB = tokenFor(
            'owner',
            { id: OTHER_WORKSPACE_ID, name: 'Empresa B' },
            { sub: 'sub-x', email: 'mesmo@x.com' },
        );
        const a = await meOf(inA);
        const b = await meOf(inB);
        expect(a.id).not.toBe(b.id);
        expect(await prisma.profile.count({ where: { email: 'mesmo@x.com' } })).toBe(2);
    });

    it('o total de ativos conta só a empresa atual (a regra do último Proprietário mora no auth)', async () => {
        await meOf(ownerA);
        await meOf(
            tokenFor(
                'owner',
                { id: OTHER_WORKSPACE_ID, name: 'Empresa B' },
                { sub: 'sub-b2', email: 'dono-b2@x.com' },
            ),
        );
        await meOf(ownerB);
        const res = await http().get('/api/v1/users').set('Authorization', ownerB).expect(200);
        expect((res.body as { activeCount: number }).activeCount).toBe(2);
        const resA = await http().get('/api/v1/users').set('Authorization', ownerA).expect(200);
        expect((resA.body as { activeCount: number }).activeCount).toBe(1);
    });

    it('o banco recusa um acesso que aponta para perfil de outra empresa', async () => {
        await meOf(ownerA);
        const b = await meOf(ownerB);
        const access = (workspaceId: string) =>
            prisma.accessLog.create({
                data: { workspaceId, kind: 'login', who: 'team', profileId: b.id, device: 'x' },
            });
        await expect(access(TEST_WORKSPACE_ID)).rejects.toThrow();
        await expect(access(OTHER_WORKSPACE_ID)).resolves.toMatchObject({ profileId: b.id });
    });
});
