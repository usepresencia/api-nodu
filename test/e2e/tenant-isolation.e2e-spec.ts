/**
 * Teste e2e do isolamento entre empresas: nenhuma rota vê ou altera dados de outra empresa.
 *
 * @module tenant-isolation.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { configureApp } from '@/app.setup.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { resetDatabase } from './support/database.js';
import { testIssuer } from './support/test-issuer.js';

const COMPANY_A = '5b0c1f4e-6a53-4f0b-9d0e-3c2a7e8d1a01';
const COMPANY_B = '9c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e5f';

/** Token da pessoa na empresa informada, com papel de proprietário nela. */
const tokenOf = (sub: string, email: string, company: string, name: string) =>
    `Bearer ${testIssuer.sign({
        sub,
        firebase_uid: `fb-${sub}`,
        firebase_project: 'demo-nodu',
        email,
        tenant: company,
        tenantName: name,
        noduMemberships: [{ companyId: company, role: 'owner', name }],
        email_verified: true,
        name: `Pessoa ${sub}`,
    })}`;

describe('Isolamento entre empresas', () => {
    let app: NestExpressApplication;
    let prisma: PrismaService;
    const http = () => request(app.getHttpServer());
    const ownerA = tokenOf('sub-a', 'dono-a@x.com', COMPANY_A, 'Empresa A');
    const ownerB = tokenOf('sub-b', 'dono-b@x.com', COMPANY_B, 'Empresa B');
    const meOf = async (token: string) =>
        (await http().get('/api/v1/me').set('Authorization', token).expect(200)).body as {
            id: string;
        };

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
            ['dono-a@x.com', COMPANY_A],
            ['dono-b@x.com', COMPANY_B],
        ]);
        expect((await prisma.accessLog.findMany()).map(r => r.workspaceId)).toEqual([COMPANY_A]);
        expect((await prisma.auditLog.findMany()).map(r => r.workspaceId).sort()).toEqual([
            COMPANY_A,
            COMPANY_B,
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
        const inA = tokenOf('sub-x', 'mesmo@x.com', COMPANY_A, 'Empresa A');
        const inB = tokenOf('sub-x', 'mesmo@x.com', COMPANY_B, 'Empresa B');
        const a = await meOf(inA);
        const b = await meOf(inB);
        expect(a.id).not.toBe(b.id);
        expect(await prisma.profile.count({ where: { email: 'mesmo@x.com' } })).toBe(2);
    });

    it('o total de ativos conta só a empresa atual (a regra do último Proprietário mora no auth)', async () => {
        await meOf(ownerA);
        await meOf(tokenOf('sub-b2', 'dono-b2@x.com', COMPANY_B, 'Empresa B'));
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
        await expect(access(COMPANY_A)).rejects.toThrow();
        await expect(access(COMPANY_B)).resolves.toMatchObject({ profileId: b.id });
    });
});
