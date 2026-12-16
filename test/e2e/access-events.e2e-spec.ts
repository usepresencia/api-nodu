/**
 * Teste e2e do webhook de eventos de acesso do login central.
 *
 * @module access-events.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { configureApp } from '@/app.setup.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { accessEvent, signAccessEvent } from './support/access-webhook.js';
import { resetDatabase } from './support/database.js';
import { TEST_WORKSPACE_ID } from './support/memberships.js';

describe('POST /access-events', () => {
    let app: NestExpressApplication;
    let prisma: PrismaService;

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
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

    const send = (body: string, signature = signAccessEvent(body)) =>
        request(app.getHttpServer())
            .post('/api/v1/access-events')
            .set('Content-Type', 'application/json')
            .set('X-Presencia-Signature', signature)
            .send(body);

    it('evento assinado cria o perfil e responde 204', async () => {
        await send(JSON.stringify(accessEvent())).expect(204);
        const profile = await prisma.profile.findUnique({
            where: {
                workspaceId_authSub: { workspaceId: TEST_WORKSPACE_ID, authSub: 'identity-nova' },
            },
        });
        expect(profile).toMatchObject({ email: 'nova@presencia.com.br', roles: ['sales'] });
        const audit = await prisma.auditLog.findMany({ where: { entity: 'profiles' } });
        expect(audit).toEqual([
            expect.objectContaining({ origin: 'integration', action: 'insert', actorId: null }),
        ]);
    });

    it('evento de outra empresa cria o perfil nela e não toca o da primeira', async () => {
        const other = '9c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e5f';
        await send(JSON.stringify(accessEvent())).expect(204);
        await send(JSON.stringify(accessEvent({ workspaceId: other, role: 'owner' }))).expect(204);
        await send(
            JSON.stringify(
                accessEvent({ workspaceId: other, type: 'access.revoked', status: null }),
            ),
        ).expect(204);
        const rows = await prisma.profile.findMany({ orderBy: { workspaceId: 'asc' } });
        expect(rows.map(r => [r.workspaceId, r.roles, r.active])).toEqual([
            [TEST_WORKSPACE_ID, ['sales'], true],
            [other, ['owner'], false],
        ]);
    });

    it('evento com empresa que não é UUID v4 responde 204 sem gravar', async () => {
        await send(JSON.stringify(accessEvent({ workspaceId: 'agencia' }))).expect(204);
        expect(await prisma.profile.count()).toBe(0);
    });

    it('evento repetido responde 204 e aplica uma vez', async () => {
        const body = JSON.stringify(accessEvent());
        await send(body).expect(204);
        await send(body).expect(204);
        expect(await prisma.auditLog.count()).toBe(1);
    });

    it('a mesma entrega duas vezes ao mesmo tempo aplica uma vez', async () => {
        const body = JSON.stringify(accessEvent());
        await Promise.all([send(body).expect(204), send(body).expect(204)]);
        expect(await prisma.profile.count()).toBe(1);
        expect(await prisma.auditLog.count()).toBe(1);
    });

    it.each([
        ['assinatura de outro corpo', (body: string) => signAccessEvent(body + ' ')],
        ['segredo errado', (body: string) => signAccessEvent(body, undefined, 'x'.repeat(40))],
        [
            't a mais de 5 minutos',
            (body: string) => signAccessEvent(body, Math.floor(Date.now() / 1000) - 400),
        ],
        ['sem assinatura', () => ''],
    ])('%s responde 401 sem gravar', async (_name, signature) => {
        const body = JSON.stringify(accessEvent());
        const response = await send(body, signature(body)).expect(401);
        expect(response.body).toMatchObject({ code: 'UNAUTHORIZED' });
        expect(await prisma.profile.count()).toBe(0);
    });

    it('assinatura com o segredo anterior (rotação) é aceita', async () => {
        const body = JSON.stringify(accessEvent());
        await send(
            body,
            signAccessEvent(body, undefined, 'segredo-anterior-do-webhook-para-testes-e2e'),
        ).expect(204);
        expect(await prisma.profile.count()).toBe(1);
    });

    it('evento de outro produto responde 204 sem gravar', async () => {
        await send(JSON.stringify(accessEvent({ productId: 'kontal' }))).expect(204);
        expect(await prisma.profile.count()).toBe(0);
    });

    it('tipo de evento novo do auth responde 204 sem gravar (o auth não fica tentando de novo)', async () => {
        await send(JSON.stringify(accessEvent({ type: 'access.client_added' }))).expect(204);
        expect(await prisma.profile.count()).toBe(0);
        expect(await prisma.accessEventApplied.count()).toBe(0);
    });

    it('aplicar um evento apaga os registros com mais de 30 dias, menos o último de cada pessoa', async () => {
        const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);
        await prisma.accessEventApplied.createMany({
            data: [
                {
                    eventId: randomUUID(),
                    workspaceId: TEST_WORKSPACE_ID,
                    identityId: 'velha-a',
                    occurredAt: daysAgo(40),
                },
                {
                    eventId: randomUUID(),
                    workspaceId: TEST_WORKSPACE_ID,
                    identityId: 'velha-a',
                    occurredAt: daysAgo(35),
                },
                {
                    eventId: randomUUID(),
                    workspaceId: TEST_WORKSPACE_ID,
                    identityId: 'velha-b',
                    occurredAt: daysAgo(50),
                },
                {
                    eventId: randomUUID(),
                    workspaceId: TEST_WORKSPACE_ID,
                    identityId: 'recente',
                    occurredAt: daysAgo(10),
                },
                {
                    eventId: randomUUID(),
                    workspaceId: TEST_WORKSPACE_ID,
                    identityId: 'recente',
                    occurredAt: daysAgo(5),
                },
            ],
        });
        await send(JSON.stringify(accessEvent())).expect(204);
        const rows = await prisma.accessEventApplied.findMany({ orderBy: { occurredAt: 'asc' } });
        expect(rows.map(row => row.identityId)).toEqual([
            'velha-b',
            'velha-a',
            'recente',
            'recente',
            'identity-nova',
        ]);
    });

    it('corpo assinado mas inválido responde 400', async () => {
        await send(JSON.stringify({ id: 'x' })).expect(400);
        await send('não é json').expect(400);
    });
});
