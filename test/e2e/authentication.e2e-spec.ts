/**
 * Teste e2e da autenticação pelo token do login central.
 *
 * @module authentication.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { configureApp } from '@/app.setup.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Controller, Get } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { accessEvent, signAccessEvent } from './support/access-webhook.js';
import { resetDatabase } from './support/database.js';
import { noduMemberships, noduTenant, TEST_WORKSPACE_ID } from './support/memberships.js';
import { testIssuer } from './support/test-issuer.js';

@Controller('rota-teste')
class ProbeController {
    @Get()
    probe() {
        return { ok: true };
    }
}

const base = {
    sub: 'sub-1',
    firebase_uid: 'fb-1',
    firebase_project: 'demo-nodu',
    email: 'ana@presencia.com.br',
    email_verified: true,
    name: 'Ana',
    ...noduTenant(),
    noduMemberships: noduMemberships('ana@presencia.com.br'),
};

const OUTRA_EMPRESA = '7c1d2e5f-8b64-4a1c-8e1f-4d3b8f9e2b02';

describe('Autenticação', () => {
    let app: NestExpressApplication;
    let prisma: PrismaService;

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [AppModule],
            controllers: [ProbeController],
        }).compile();
        app = moduleRef.createNestApplication<NestExpressApplication>({ rawBody: true });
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

    const get = (token?: string) => {
        const call = request(app.getHttpServer()).get('/api/v1/rota-teste');
        return token ? call.set('Authorization', `Bearer ${token}`) : call;
    };

    it('responde 401 sem token', async () => {
        await get().expect(401);
    });

    it('responde 401 para token de outra audience', async () => {
        await get(testIssuer.sign({ ...base, aud: 'api-kontal' })).expect(401);
    });

    it('responde 403 sem o escopo api', async () => {
        await get(testIssuer.sign({ ...base, scope: 'outro' })).expect(403);
    });

    it('token sem e-mail recebe 403 ACCESS_NOT_GRANTED, não sessão encerrada', async () => {
        const response = await get(testIssuer.sign({ ...base, email: undefined })).expect(403);
        expect(response.body).toMatchObject({ code: 'ACCESS_NOT_GRANTED' });
    });

    it('RF-007: cria o perfil no primeiro acesso', async () => {
        await get(testIssuer.sign(base)).expect(200);
        expect(await prisma.profile.count()).toBe(1);
    });

    it('primeiro acesso em paralelo cria um único perfil', async () => {
        const token = testIssuer.sign(base);
        const responses = await Promise.all([get(token), get(token), get(token)]);
        expect(responses.map(r => r.status)).toEqual([200, 200, 200]);
        expect(await prisma.profile.count()).toBe(1);
    });

    it('outra conta com o mesmo e-mail recebe 403 ACCESS_NOT_GRANTED sem criar outro perfil', async () => {
        await get(testIssuer.sign(base)).expect(200);
        const response = await get(
            testIssuer.sign({ ...base, sub: 'sub-2', email: 'ANA@presencia.com.br' }),
        ).expect(403);
        expect(response.body).toMatchObject({ code: 'ACCESS_NOT_GRANTED' });
        expect(await prisma.profile.count()).toBe(1);
    });

    it('primeiro login com vínculo nas claims cria o perfil com o papel das claims', async () => {
        await get(
            testIssuer.sign({
                ...base,
                noduMemberships: noduMemberships(base.email, 'strategy'),
            }),
        ).expect(200);
        expect(await prisma.profile.findFirstOrThrow()).toMatchObject({ roles: ['strategy'] });
    });

    it('login sem vínculo da NODU nas claims responde 403 ACCESS_NOT_GRANTED', async () => {
        const outra = [{ companyId: OUTRA_EMPRESA, role: 'owner', name: 'Outra' }];
        for (const claims of [{ noduMemberships: undefined }, { noduMemberships: outra }]) {
            const response = await get(testIssuer.sign({ ...base, ...claims })).expect(403);
            expect(response.body).toMatchObject({ code: 'ACCESS_NOT_GRANTED' });
        }
        expect(await prisma.profile.count()).toBe(0);
    });

    it('token sem tenant é 401', async () => {
        await get(testIssuer.sign({ ...base, tenant: undefined, tenantName: undefined })).expect(
            401,
        );
        await get(testIssuer.sign({ ...base, tenant: 'agencia' })).expect(401);
        expect(await prisma.profile.count()).toBe(0);
    });

    it('tenant sem vínculo é 403 ACCESS_NOT_GRANTED', async () => {
        const response = await get(
            testIssuer.sign({ ...base, ...noduTenant(OUTRA_EMPRESA) }),
        ).expect(403);
        expect(response.body).toMatchObject({ code: 'ACCESS_NOT_GRANTED' });
        expect(await prisma.profile.count()).toBe(0);
    });

    it('papel vem do vínculo do tenant', async () => {
        await get(
            testIssuer.sign({
                ...base,
                noduMemberships: [
                    { companyId: OUTRA_EMPRESA, role: 'owner', name: 'Outra' },
                    { companyId: TEST_WORKSPACE_ID, role: 'strategy', name: 'Agência Teste' },
                ],
            }),
        ).expect(200);
        expect(await prisma.profile.findFirstOrThrow()).toMatchObject({ roles: ['strategy'] });
    });

    it('webhook granted depois do login não cria segundo perfil', async () => {
        await get(testIssuer.sign(base)).expect(200);
        const body = JSON.stringify(
            accessEvent({
                identityId: base.sub,
                email: base.email,
                firebaseUid: base.firebase_uid,
            }),
        );
        await request(app.getHttpServer())
            .post('/api/v1/access-events')
            .set('Content-Type', 'application/json')
            .set('X-Presencia-Signature', signAccessEvent(body))
            .send(body)
            .expect(204);
        expect(await prisma.profile.count()).toBe(1);
        expect(await prisma.profile.findFirstOrThrow()).toMatchObject({
            authSub: base.sub,
            roles: ['sales'],
            active: true,
        });
    });

    it('RF-006: perfil inativo recebe 403 ACCESS_NOT_GRANTED', async () => {
        const token = testIssuer.sign(base);
        await get(token).expect(200);
        await prisma.profile.updateMany({ data: { active: false } });
        const response = await get(token).expect(403);
        expect(response.body).toMatchObject({ code: 'ACCESS_NOT_GRANTED' });
    });

    it('health continua público', async () => {
        await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    });

    it('RF-022: o primeiro acesso grava uma linha insert em audit_log com a própria pessoa como autor', async () => {
        await get(testIssuer.sign(base)).expect(200);
        const profile = await prisma.profile.findFirstOrThrow();
        const rows = await prisma.auditLog.findMany();
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
            actorId: profile.id,
            entity: 'profiles',
            entityId: profile.id,
            action: 'insert',
            before: null,
        });
    });

    it('RF-022: a troca de e-mail do login central grava update em audit_log', async () => {
        await get(testIssuer.sign(base)).expect(200);
        await get(testIssuer.sign({ ...base, email: 'ana@novo.com.br' })).expect(200);
        const rows = await prisma.auditLog.findMany({ orderBy: { id: 'asc' } });
        expect(rows.map(r => r.action)).toEqual(['insert', 'update']);
        expect(rows[1]).toMatchObject({
            before: { email: 'ana@presencia.com.br' },
            after: { email: 'ana@novo.com.br' },
        });
    });
});
