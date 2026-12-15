/**
 * Teste e2e das rotas de administração de usuários.
 *
 * @module users.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { configureApp } from '@/app.setup.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import type { UserResponse } from '@/presentation/users/users.mapper.js';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { resetDatabase } from './support/database.js';
import { testIssuer } from './support/test-issuer.js';

const claims = (sub: string, email: string) => ({
    sub,
    firebase_uid: `fb-${sub}`,
    firebase_project: 'demo-nodu',
    email,
    email_verified: true,
    name: 'Pessoa',
});

describe('Rotas /users', () => {
    let app: NestExpressApplication;
    let prisma: PrismaService;
    const owner = `Bearer ${testIssuer.sign(claims('sub-owner', 'owner@presencia.com.br'))}`;
    const salesToken = `Bearer ${testIssuer.sign(claims('sub-sales', 'vendas@presencia.com.br'))}`;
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
        await http().get('/api/v1/me').set('Authorization', owner).expect(200);
    });

    afterAll(async () => {
        await app.close();
    });

    const register = (email: string) =>
        http()
            .post('/api/v1/users')
            .set('Authorization', owner)
            .send({ name: 'Nova Pessoa', email, roles: ['sales'] });

    it('RF-008: proprietário cadastra e a pessoa aparece pendente na lista', async () => {
        const created = await register('nova@presencia.com.br').expect(201);
        expect(created.body).toMatchObject({ email: 'nova@presencia.com.br', pending: true });
        const list = await http().get('/api/v1/users').set('Authorization', owner).expect(200);
        const body = list.body as { users: UserResponse[]; activeCount: number };
        expect(body.users.find(u => u.email === 'nova@presencia.com.br')).toMatchObject({
            pending: true,
            roles: ['sales'],
        });
        expect(body.activeCount).toBe(2);
    });

    it('RF-010: sales recebe 403 FORBIDDEN em GET /users', async () => {
        await http().get('/api/v1/me').set('Authorization', salesToken).expect(200);
        await prisma.profile.updateMany({
            where: { email: 'vendas@presencia.com.br' },
            data: { roles: ['sales'] },
        });
        const response = await http()
            .get('/api/v1/users')
            .set('Authorization', salesToken)
            .expect(403);
        expect(response.body).toMatchObject({ code: 'FORBIDDEN' });
    });

    it('RN-007: PATCH tirando o próprio papel owner responde 409 CONFLICT', async () => {
        const me = await http().get('/api/v1/me').set('Authorization', owner).expect(200);
        const response = await http()
            .patch(`/api/v1/users/${(me.body as { id: string }).id}`)
            .set('Authorization', owner)
            .send({ roles: ['sales'], active: true, hiddenScreens: [] })
            .expect(409);
        expect(response.body).toMatchObject({ code: 'CONFLICT' });
    });

    it('RF-061: arquivar some da lista; restaurar volta', async () => {
        const created = await register('saida@presencia.com.br').expect(201);
        const id = (created.body as UserResponse).id;
        const emails = async (archived: boolean) =>
            (
                (
                    await http()
                        .get(`/api/v1/users?archived=${archived}`)
                        .set('Authorization', owner)
                        .expect(200)
                ).body as { users: UserResponse[] }
            ).users.map(u => u.email);

        const archivedRes = await http()
            .post(`/api/v1/users/${id}/archive`)
            .set('Authorization', owner)
            .expect(200);
        expect((archivedRes.body as UserResponse).archivedAt).not.toBeNull();
        expect(await emails(false)).not.toContain('saida@presencia.com.br');
        expect(await emails(true)).toContain('saida@presencia.com.br');
        const row = await prisma.profile.findFirstOrThrow({
            where: { email: 'saida@presencia.com.br' },
        });
        expect(row.archivedAt).not.toBeNull();
        expect(row.updatedAt).toEqual(row.archivedAt);

        await http().post(`/api/v1/users/${id}/restore`).set('Authorization', owner).expect(200);
        expect(await emails(false)).toContain('saida@presencia.com.br');
    });

    describe('RN-007: o próprio proprietário não se tranca para fora', () => {
        const snapshot = async () => ({
            profiles: await prisma.profile.findMany({ orderBy: { email: 'asc' } }),
            audit: await prisma.auditLog.count(),
        });
        const selfId = async () => {
            const me = await http().get('/api/v1/me').set('Authorization', owner).expect(200);
            return (me.body as { id: string }).id;
        };

        it('arquivar a si mesmo responde 409 CONFLICT e não grava nem audita', async () => {
            const id = await selfId();
            const before = await snapshot();
            const response = await http()
                .post(`/api/v1/users/${id}/archive`)
                .set('Authorization', owner)
                .expect(409);
            expect(response.body).toMatchObject({ code: 'CONFLICT' });
            expect(await snapshot()).toEqual(before);
        });

        it('desativar a si mesmo responde 409 CONFLICT e não grava nem audita', async () => {
            const id = await selfId();
            const before = await snapshot();
            const response = await http()
                .patch(`/api/v1/users/${id}`)
                .set('Authorization', owner)
                .send({ roles: ['owner'], active: false, hiddenScreens: [] })
                .expect(409);
            expect(response.body).toMatchObject({ code: 'CONFLICT' });
            expect(await snapshot()).toEqual(before);
        });
    });

    it('conta com o e-mail pré-cadastrado, mas não verificado, não vincula o perfil', async () => {
        await register('lenta@presencia.com.br').expect(201);
        const unverified = testIssuer.sign({
            ...claims('sub-lenta', 'lenta@presencia.com.br'),
            email_verified: false,
        });
        const response = await http()
            .get('/api/v1/me')
            .set('Authorization', `Bearer ${unverified}`)
            .expect(403);
        expect(response.body).toMatchObject({ code: 'EMAIL_NOT_VERIFIED' });
        const profile = await prisma.profile.findFirstOrThrow({
            where: { email: 'lenta@presencia.com.br' },
        });
        expect(profile.authSub).toBeNull();
    });

    it('campo desconhecido no corpo responde 400 VALIDATION_ERROR', async () => {
        const response = await http()
            .post('/api/v1/users')
            .set('Authorization', owner)
            .send({ name: 'Ana', email: 'a@x.com', roles: [], extra: 1 })
            .expect(400);
        expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' });
    });

    it('id que não é UUID e archived inválido respondem 400 VALIDATION_ERROR', async () => {
        const codes = [
            await http().post('/api/v1/users/xyz/archive').set('Authorization', owner).expect(400),
            await http()
                .patch('/api/v1/users/xyz')
                .set('Authorization', owner)
                .send({ roles: [], active: true, hiddenScreens: [] })
                .expect(400),
            await http()
                .get('/api/v1/users?archived=talvez')
                .set('Authorization', owner)
                .expect(400),
        ].map(response => (response.body as { code: string }).code);
        expect(codes).toEqual(['VALIDATION_ERROR', 'VALIDATION_ERROR', 'VALIDATION_ERROR']);
    });

    it('e-mail inválido volta com a mensagem de campo em português', async () => {
        const response = await register('ana@presencia').expect(400);
        expect((response.body as { errors: { email: string[] } }).errors.email).toEqual([
            'Informe um e-mail válido.',
        ]);
    });

    it('arquivar de novo não muda a data do arquivamento nem audita', async () => {
        const created = await register('dupla@presencia.com.br').expect(201);
        const id = (created.body as UserResponse).id;
        const archive = () =>
            http().post(`/api/v1/users/${id}/archive`).set('Authorization', owner).expect(200);
        await archive();
        const first = await prisma.profile.findUniqueOrThrow({ where: { id } });
        const audits = await prisma.auditLog.count();
        await archive();
        const second = await prisma.profile.findUniqueOrThrow({ where: { id } });
        expect(second.archivedAt).toEqual(first.archivedAt);
        expect(await prisma.auditLog.count()).toBe(audits);
    });
});
