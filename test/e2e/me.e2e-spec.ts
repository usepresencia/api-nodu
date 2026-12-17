/**
 * Teste e2e das rotas do próprio perfil e de nomes de perfis.
 *
 * @module me.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { configureApp } from '@/app.setup.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import type { MeResponse } from '@/presentation/me/me.mapper.js';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { resetDatabase } from './support/database.js';
import {
    noduMemberships,
    noduTenant,
    TEST_WORKSPACE_ID,
    TEST_WORKSPACE_NAME,
} from './support/memberships.js';
import { testIssuer } from './support/test-issuer.js';

const claims = (sub: string, email: string) => ({
    sub,
    firebase_uid: `fb-${sub}`,
    firebase_project: 'demo-nodu',
    email,
    ...noduTenant(),
    noduMemberships: noduMemberships(email),
    email_verified: true,
    name: 'Ana',
});

describe('Rotas /me e /profiles/names', () => {
    let app: NestExpressApplication;
    let prisma: PrismaService;
    const token = testIssuer.sign(claims('sub-ana', 'ana@presencia.com.br'));
    const http = () => request(app.getHttpServer());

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

    it('perfil sem papéis recebe 200 com todos os painéis null', async () => {
        await http().get('/api/v1/me').set('Authorization', `Bearer ${token}`).expect(200);
        await prisma.profile.updateMany({ data: { roles: [] } });
        const response = await http()
            .get('/api/v1/me')
            .set('Authorization', `Bearer ${token}`)
            .expect(200);
        expect(response.body).toMatchObject({
            email: 'ana@presencia.com.br',
            name: 'Ana',
            roles: [],
            panels: { sales: null, operations: null, traffic: null },
            financial: false,
        });
    });

    it('/me devolve a empresa do token e a lista das empresas em ordem alfabética', async () => {
        const outra = '7c1d2e5f-8b64-4a1c-8e1f-4d3b8f9e2b02';
        const maisUma = '9e3f4a7b-0d86-4c3e-a031-6f5d0b1c4d03';
        const multi = testIssuer.sign({
            ...claims('sub-ana', 'ana@presencia.com.br'),
            noduMemberships: [
                { companyId: maisUma, role: 'sales', name: 'Zeta' },
                { companyId: TEST_WORKSPACE_ID, role: 'sales', name: TEST_WORKSPACE_NAME },
                { companyId: outra, role: 'sales', name: 'Ótima' },
            ],
        });
        const response = await http()
            .get('/api/v1/me')
            .set('Authorization', `Bearer ${multi}`)
            .expect(200);
        const me = response.body as MeResponse;
        expect(me.workspace).toEqual({ id: TEST_WORKSPACE_ID, name: TEST_WORKSPACE_NAME });
        expect(me.workspaces).toEqual([
            { id: TEST_WORKSPACE_ID, name: TEST_WORKSPACE_NAME },
            { id: outra, name: 'Ótima' },
            { id: maisUma, name: 'Zeta' },
        ]);
    });

    it('vínculo com id fora do UUID v4 fica fora de /me.workspaces e não quebra o /me', async () => {
        const token = testIssuer.sign({
            ...claims('sub-ana', 'ana@presencia.com.br'),
            noduMemberships: [
                { companyId: TEST_WORKSPACE_ID, role: 'sales', name: TEST_WORKSPACE_NAME },
                { companyId: 'agencia-antiga', role: 'sales', name: 'Antiga' },
            ],
        });
        const response = await http()
            .get('/api/v1/me')
            .set('Authorization', `Bearer ${token}`)
            .expect(200);
        expect((response.body as MeResponse).workspaces).toEqual([
            { id: TEST_WORKSPACE_ID, name: TEST_WORKSPACE_NAME },
        ]);
    });

    it('companyId em maiúsculas igual ao tenant dá o papel certo, não 403', async () => {
        const token = testIssuer.sign({
            ...claims('sub-ana', 'ana@presencia.com.br'),
            noduMemberships: [
                {
                    companyId: TEST_WORKSPACE_ID.toUpperCase(),
                    role: 'owner',
                    name: TEST_WORKSPACE_NAME,
                },
            ],
        });
        const response = await http()
            .get('/api/v1/me')
            .set('Authorization', `Bearer ${token}`)
            .expect(200);
        const me = response.body as MeResponse;
        expect(me.roles).toEqual(['owner']);
        expect(me.workspaces).toEqual([{ id: TEST_WORKSPACE_ID, name: TEST_WORKSPACE_NAME }]);
    });

    it('vínculos repetidos aparecem uma vez em /me.workspaces', async () => {
        const token = testIssuer.sign({
            ...claims('sub-ana', 'ana@presencia.com.br'),
            noduMemberships: [
                { companyId: TEST_WORKSPACE_ID, role: 'sales', name: TEST_WORKSPACE_NAME },
                { companyId: TEST_WORKSPACE_ID.toUpperCase(), role: 'owner', name: 'Repetida' },
            ],
        });
        const response = await http()
            .get('/api/v1/me')
            .set('Authorization', `Bearer ${token}`)
            .expect(200);
        const me = response.body as MeResponse;
        expect(me.roles).toEqual(['sales']);
        expect(me.workspaces).toEqual([{ id: TEST_WORKSPACE_ID, name: TEST_WORKSPACE_NAME }]);
    });

    it('RF-011: proprietário vê os painéis calculados', async () => {
        await http().get('/api/v1/me').set('Authorization', `Bearer ${token}`).expect(200);
        await prisma.profile.updateMany({ data: { roles: ['owner'] } });
        const response = await http()
            .get('/api/v1/me')
            .set('Authorization', `Bearer ${token}`)
            .expect(200);
        expect((response.body as MeResponse).panels).toEqual({
            sales: 'full',
            operations: 'full',
            traffic: 'full',
        });
        expect((response.body as MeResponse).financial).toBe(true);
    });

    it('/me traz a marca da empresa, com o nome do token como padrão', async () => {
        const response = await http()
            .get('/api/v1/me')
            .set('Authorization', `Bearer ${token}`)
            .expect(200);
        expect((response.body as MeResponse).brand).toEqual({
            agency: TEST_WORKSPACE_NAME,
            contact: '',
        });
    });

    it('RN-006: PATCH /me troca só o nome', async () => {
        const response = await http()
            .patch('/api/v1/me')
            .set('Authorization', `Bearer ${token}`)
            .send({ name: ' Ana Paula ', roles: ['owner'] })
            .expect(200);
        expect(response.body).toMatchObject({ name: 'Ana Paula', roles: ['sales'] });
    });

    it('PATCH /me com nome de 1 caractere responde 400 PROFILE_NAME_INVALID', async () => {
        const response = await http()
            .patch('/api/v1/me')
            .set('Authorization', `Bearer ${token}`)
            .send({ name: 'A' })
            .expect(400);
        expect(response.body).toMatchObject({ code: 'PROFILE_NAME_INVALID' });
    });

    it('RF-012: nomes por lista de ids', async () => {
        const meResponse = await http()
            .get('/api/v1/me')
            .set('Authorization', `Bearer ${token}`)
            .expect(200);
        const me = meResponse.body as MeResponse;
        const response = await http()
            .get(`/api/v1/profiles/names?ids=${me.id}`)
            .set('Authorization', `Bearer ${token}`)
            .expect(200);
        expect(response.body).toEqual([{ id: me.id, name: 'Ana' }]);
    });

    it('RF-012: id inválido responde 400', async () => {
        const response = await http()
            .get('/api/v1/profiles/names?ids=nao-e-uuid')
            .set('Authorization', `Bearer ${token}`)
            .expect(400);
        expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' });
    });

    it('RN-009: sem login não há nomes', async () => {
        await http()
            .get('/api/v1/profiles/names?ids=00000000-0000-0000-0000-000000000000')
            .expect(401);
    });
});
