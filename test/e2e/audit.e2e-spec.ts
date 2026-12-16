/**
 * Teste e2e do registro de acessos e da leitura do registro do sistema.
 *
 * @module audit.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { configureApp } from '@/app.setup.js';
import {
    ACCESS_LOG_REPOSITORY,
    type IAccessLogRepository,
} from '@/domain/repositories/access-log.repository.interface.js';
import { accessLockKey } from '@/infrastructure/persistence/access-log.prisma.repository.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Logger } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { resetDatabase } from './support/database.js';
import { noduMemberships, noduTenant, TEST_WORKSPACE_ID } from './support/memberships.js';
import { testIssuer } from './support/test-issuer.js';

const claims = (sub: string, email: string) => ({
    sub,
    firebase_uid: `fb-${sub}`,
    firebase_project: 'demo-nodu',
    email,
    ...noduTenant(),
    noduMemberships: noduMemberships(email),
    email_verified: true,
    name: 'Pessoa',
});

describe('Rotas /accesses e /audit', () => {
    let app: NestExpressApplication;
    let prisma: PrismaService;
    const owner = `Bearer ${testIssuer.sign(claims('sub-owner', 'owner@presencia.com.br'))}`;
    const sales = `Bearer ${testIssuer.sign(claims('sub-sales', 'vendas@presencia.com.br'))}`;
    const strategy = `Bearer ${testIssuer.sign(claims('sub-strat', 'estrategia@presencia.com.br'))}`;
    const http = () => request(app.getHttpServer());
    const login = (token: string, body: object = {}) =>
        http().post('/api/v1/accesses').set('Authorization', token).send(body);

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        app = moduleRef.createNestApplication<NestExpressApplication>();
        configureApp(app);
        await app.init();
        prisma = app.get(PrismaService);
    });

    beforeEach(async () => {
        await resetDatabase(prisma);
        await http().get('/api/v1/me').set('Authorization', owner).expect(200);
        await http().get('/api/v1/me').set('Authorization', sales).expect(200);
        await http().get('/api/v1/me').set('Authorization', strategy).expect(200);
        await prisma.profile.updateMany({
            where: { email: 'vendas@presencia.com.br' },
            data: { roles: ['sales'] },
        });
        await prisma.profile.updateMany({
            where: { email: 'estrategia@presencia.com.br' },
            data: { roles: ['strategy'] },
        });
    });

    afterAll(async () => {
        await app.close();
    });

    it('RN-036: dois logins iguais em 30 minutos gravam uma linha', async () => {
        const body = {
            ip: '177.10.20.30',
            userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/120.0',
        };
        await login(sales, body).expect(204);
        await login(sales, body).expect(204);
        const rows = await prisma.accessLog.findMany();
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
            kind: 'login',
            who: 'team',
            ipPrefix: '177.10.20.x',
            device: 'Computador · Chrome · Windows',
        });
    });

    it('RN-036: o repositório grava uma linha só quando muitas chegam juntas', async () => {
        const repo = app.get<IAccessLogRepository>(ACCESS_LOG_REPOSITORY);
        const profile = await prisma.profile.findFirstOrThrow({
            where: { email: 'vendas@presencia.com.br' },
        });
        const entry = {
            kind: 'login' as const,
            who: 'team' as const,
            profileId: profile.id,
            device: 'Computador · Chrome',
            ipPrefix: '177.10.20.x',
            city: null,
            region: null,
            country: null,
        };
        const since = new Date(Date.now() - 30 * 60 * 1000);
        const results = await Promise.all(
            Array.from({ length: 20 }, () =>
                repo.recordUnlessRecent(TEST_WORKSPACE_ID, entry, since),
            ),
        );
        expect(results.filter(Boolean)).toHaveLength(1);
        expect(await prisma.accessLog.count()).toBe(1);
    });

    it('RN-036: se outro registro igual está em andamento, este é pulado sem esperar', async () => {
        const repo = app.get<IAccessLogRepository>(ACCESS_LOG_REPOSITORY);
        const profile = await prisma.profile.findFirstOrThrow({
            where: { email: 'vendas@presencia.com.br' },
        });
        const entry = {
            kind: 'login' as const,
            who: 'team' as const,
            profileId: profile.id,
            device: 'Computador · Chrome',
            ipPrefix: '177.10.20.x',
            city: null,
            region: null,
            country: null,
        };
        const since = new Date(Date.now() - 30 * 60 * 1000);
        await prisma.$transaction(async tx => {
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${accessLockKey(TEST_WORKSPACE_ID, entry)}, 0))`;
            expect(await repo.recordUnlessRecent(TEST_WORKSPACE_ID, entry, since)).toBe(false);
            // Outro aparelho não depende desse registro e grava.
            expect(
                await repo.recordUnlessRecent(
                    TEST_WORKSPACE_ID,
                    { ...entry, device: 'Celular · Safari' },
                    since,
                ),
            ).toBe(true);
        });
        expect(await prisma.accessLog.count()).toBe(1);
    });

    it('RN-036: aparelho diferente grava outra linha', async () => {
        await login(sales, { userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/120.0' }).expect(204);
        await login(sales, { userAgent: 'Mozilla/5.0 (Android 14) Mobile Firefox/120.0' }).expect(
            204,
        );
        expect(await prisma.accessLog.count()).toBe(2);
    });

    it('RN-036: falha ao gravar não muda a resposta 204', async () => {
        const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
        await prisma.$executeRawUnsafe('ALTER TABLE access_log RENAME TO access_log_off');
        try {
            await login(sales).expect(204);
        } finally {
            await prisma.$executeRawUnsafe('ALTER TABLE access_log_off RENAME TO access_log');
        }
        // A gravação foi tentada e falhou: o erro vai para o log, sem dado pessoal.
        const messages = logged.mock.calls.map(call => String(call[0]));
        expect(messages.some(m => m.startsWith('Falha ao registrar o login: '))).toBe(true);
        expect(messages.join(' ')).not.toContain('vendas@presencia.com.br');
        logged.mockRestore();
    });

    it('POST /accesses sem corpo responde 204 e grava o login', async () => {
        await http().post('/api/v1/accesses').set('Authorization', sales).expect(204);
        expect(await prisma.accessLog.count()).toBe(1);
    });

    it('corpo inválido em POST /accesses responde 400 VALIDATION_ERROR', async () => {
        const response = await login(sales, { ip: 'x'.repeat(65) }).expect(400);
        expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' });
        await login(sales, { extra: 1 }).expect(400);
    });

    it('RF-023: alterações só para proprietário; acessos para proprietário e strategy', async () => {
        await http().get('/api/v1/audit/changes').set('Authorization', owner).expect(200);
        await http().get('/api/v1/audit/changes').set('Authorization', strategy).expect(403);
        await http().get('/api/v1/audit/changes').set('Authorization', sales).expect(403);
        await http().get('/api/v1/audit/accesses').set('Authorization', owner).expect(200);
        await http().get('/api/v1/audit/accesses').set('Authorization', strategy).expect(200);
        await http().get('/api/v1/audit/accesses').set('Authorization', sales).expect(403);
    });

    it('RF-023: devolve no máximo 80 itens, do mais recente ao mais antigo', async () => {
        const profile = await prisma.profile.findFirstOrThrow({
            where: { email: 'vendas@presencia.com.br' },
        });
        await prisma.accessLog.createMany({
            data: Array.from({ length: 85 }, (_, i) => ({
                workspaceId: TEST_WORKSPACE_ID,
                kind: 'login' as const,
                who: 'team' as const,
                profileId: profile.id,
                device: `d${i}`,
                occurredAt: new Date(Date.UTC(2026, 0, 1, 0, i)),
            })),
        });
        const response = await http()
            .get('/api/v1/audit/accesses')
            .set('Authorization', owner)
            .expect(200);
        const items = response.body as { device: string; profile: { name: string } | null }[];
        expect(items).toHaveLength(80);
        expect(items[0]?.device).toBe('d84');
        expect(items[79]?.device).toBe('d5');
        expect(items[0]?.profile).toMatchObject({ name: expect.any(String) as string });
    });

    it('RF-023: alterações trazem autor, id em texto e before/after crus', async () => {
        const response = await http()
            .get('/api/v1/audit/changes')
            .set('Authorization', owner)
            .expect(200);
        const items = response.body as {
            id: string;
            actor: { name: string } | null;
            entity: string;
            after: unknown;
        }[];
        expect(items.length).toBeGreaterThan(0);
        expect(typeof items[0]?.id).toBe('string');
        expect(items[0]).toHaveProperty('before');
        expect(items[0]?.after).toBeDefined();
    });

    it('RF-023: a alteração traz o autor (id e nome), mesmo arquivado', async () => {
        const salesProfile = await prisma.profile.findFirstOrThrow({
            where: { email: 'vendas@presencia.com.br' },
        });
        const adminId = (
            await prisma.profile.findFirstOrThrow({ where: { email: 'owner@presencia.com.br' } })
        ).id;
        await prisma.auditLog.create({
            data: {
                workspaceId: TEST_WORKSPACE_ID,
                actorId: adminId,
                origin: 'user',
                entity: 'profiles',
                entityId: salesProfile.id,
                action: 'insert',
                after: {},
            },
        });
        await prisma.auditLog.create({
            data: {
                workspaceId: TEST_WORKSPACE_ID,
                actorId: salesProfile.id,
                origin: 'user',
                entity: 'profiles',
                entityId: salesProfile.id,
                action: 'update',
            },
        });
        await prisma.profile.update({
            where: { id: salesProfile.id },
            data: { archivedAt: new Date() },
        });

        const response = await http()
            .get('/api/v1/audit/changes')
            .set('Authorization', owner)
            .expect(200);
        const items = response.body as {
            actor: { id: string; name: string } | null;
            entityId: string;
            action: string;
        }[];
        const adminProfile = await prisma.profile.findFirstOrThrow({
            where: { email: 'owner@presencia.com.br' },
        });
        const registered = items.find(
            i => i.action === 'insert' && i.actor?.id === adminProfile.id,
        );
        expect(registered?.actor).toEqual({ id: adminProfile.id, name: adminProfile.name });
        const byArchived = items.find(i => i.actor?.id === salesProfile.id);
        expect(byArchived?.actor).toEqual({ id: salesProfile.id, name: salesProfile.name });
    });
});
