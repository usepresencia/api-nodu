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
import request from 'supertest';
import { accessEvent, signAccessEvent } from './support/access-webhook.js';
import { resetDatabase } from './support/database.js';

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
        const profile = await prisma.profile.findUnique({ where: { authSub: 'identity-nova' } });
        expect(profile).toMatchObject({ email: 'nova@presencia.com.br', roles: ['sales'] });
        const audit = await prisma.auditLog.findMany({ where: { entity: 'profiles' } });
        expect(audit).toEqual([
            expect.objectContaining({ origin: 'integration', action: 'insert', actorId: null }),
        ]);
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

    it('evento de outro workspace ou produto responde 204 sem gravar', async () => {
        await send(JSON.stringify(accessEvent({ workspaceId: 'outra' }))).expect(204);
        await send(JSON.stringify(accessEvent({ productId: 'kontal' }))).expect(204);
        expect(await prisma.profile.count()).toBe(0);
    });

    it('corpo assinado mas inválido responde 400', async () => {
        await send(JSON.stringify({ id: 'x' })).expect(400);
        await send('não é json').expect(400);
    });
});
