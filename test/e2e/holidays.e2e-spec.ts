/**
 * Teste e2e dos feriados da empresa.
 *
 * @module holidays.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { configureApp } from '@/app.setup.js';
import type { Role } from '@/domain/access/role.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { resetDatabase } from './support/database.js';
import { TEST_WORKSPACE_ID, TEST_WORKSPACE_NAME } from './support/memberships.js';
import { testIssuer } from './support/test-issuer.js';

const OTHER_WORKSPACE_ID = '9c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e5f';

type HolidayBody = {
    id: string | null;
    date: string;
    name: string;
    national: boolean;
    archivedAt: string | null;
};

/** Token de quem tem o papel na empresa informada (a de teste, se omitida). */
const tokenOf = (
    role: Role,
    workspace: { id: string; name: string } = { id: TEST_WORKSPACE_ID, name: TEST_WORKSPACE_NAME },
) =>
    `Bearer ${testIssuer.sign({
        sub: `sub-${role}-${workspace.id}`,
        firebase_uid: `fb-${role}-${workspace.id}`,
        firebase_project: 'demo-nodu',
        email: `${role}@${workspace.id}.com`,
        tenant: workspace.id,
        tenantName: workspace.name,
        noduMemberships: [{ companyId: workspace.id, role, name: workspace.name }],
        email_verified: true,
        name: `Pessoa ${role}`,
    })}`;

describe('Rotas /holidays', () => {
    let app: NestExpressApplication;
    let prisma: PrismaService;
    const http = () => request(app.getHttpServer());
    const owner = tokenOf('owner');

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

    const list = async (year: number, archived = false, token = owner) =>
        (
            (
                await http()
                    .get(`/api/v1/holidays?year=${year}&archived=${archived}`)
                    .set('Authorization', token)
                    .expect(200)
            ).body as { holidays: HolidayBody[] }
        ).holidays;

    const create = (body: object, token = owner) =>
        http().post('/api/v1/holidays').set('Authorization', token).send(body);

    const action = (id: string, name: 'archive' | 'unarchive', token = owner) =>
        http().post(`/api/v1/holidays/${id}/${name}`).set('Authorization', token);

    it('GET traz os 11 nacionais de 2028, sem nada cadastrado', async () => {
        const holidays = await list(2028);
        expect(holidays).toHaveLength(11);
        expect(holidays.every(h => h.national && h.id === null && h.archivedAt === null)).toBe(
            true,
        );
        expect(holidays.map(h => h.date)).toEqual([...holidays.map(h => h.date)].sort());
    });

    it.each(['', '?year=1999', '?year=2101', '?year=abc', '?year=2026&archived=talvez'])(
        'GET %s responde 400',
        async query => {
            await http().get(`/api/v1/holidays${query}`).set('Authorization', owner).expect(400);
        },
    );

    it('inclui, lista na ordem da data, renomeia, arquiva, lista arquivados e desarquiva, com auditoria', async () => {
        const created = await create({ date: '2026-12-24', name: 'Véspera de Natal' }).expect(201);
        expect(created.body).toMatchObject({
            date: '2026-12-24',
            name: 'Véspera de Natal',
            national: false,
            archivedAt: null,
        });
        const id = (created.body as HolidayBody).id as string;
        const dates = (await list(2026)).map(h => h.date);
        expect(dates).toEqual([...dates].sort());
        expect(dates).toContain('2026-12-24');

        const renamed = await http()
            .patch(`/api/v1/holidays/${id}`)
            .set('Authorization', owner)
            .send({ name: 'Recesso' })
            .expect(200);
        expect(renamed.body).toMatchObject({ id, name: 'Recesso' });

        const archived = await action(id, 'archive').expect(200);
        expect((archived.body as HolidayBody).archivedAt).not.toBeNull();
        expect((await list(2026)).some(h => h.id === id)).toBe(false);
        const onlyArchived = await list(2026, true);
        expect(onlyArchived.map(h => h.id)).toEqual([id]);

        const back = await action(id, 'unarchive').expect(200);
        expect(back.body).toMatchObject({ id, archivedAt: null });
        expect((await list(2026)).some(h => h.id === id)).toBe(true);

        const audits = await prisma.auditLog.findMany({
            where: { entity: 'holiday' },
            orderBy: { id: 'asc' },
        });
        expect(audits.map(a => a.action)).toEqual(['insert', 'update', 'update', 'update']);
        expect(audits.every(a => a.entityId === id)).toBe(true);
    });

    it('incluir numa data arquivada desarquiva com o nome novo', async () => {
        const first = (await create({ date: '2026-12-24', name: 'Véspera' }).expect(201))
            .body as HolidayBody;
        await action(first.id as string, 'archive').expect(200);
        const again = await create({ date: '2026-12-24', name: 'Recesso' }).expect(201);
        expect(again.body).toMatchObject({ id: first.id, name: 'Recesso', archivedAt: null });
        expect(await prisma.holiday.count()).toBe(1);
    });

    it('feriado em 25/12 responde 409 (nacional); data com feriado ativo responde 409', async () => {
        const national = await create({ date: '2026-12-25', name: 'Natal da empresa' }).expect(409);
        expect(national.body).toMatchObject({
            code: 'CONFLICT',
            message: 'Esta data já é feriado nacional.',
        });
        await create({ date: '2026-12-24', name: 'Véspera' }).expect(201);
        const taken = await create({ date: '2026-12-24', name: 'Outra' }).expect(409);
        expect(taken.body).toMatchObject({
            code: 'CONFLICT',
            message: 'Já existe um feriado nesta data.',
        });
    });

    it('gravações concorrentes na mesma data: uma cria, as outras recebem 409', async () => {
        const results = await Promise.all(
            Array.from({ length: 5 }, (_, i) =>
                create({ date: '2026-12-24', name: `Véspera ${i}` }),
            ),
        );
        const statuses = results.map(r => r.status).sort();
        expect(statuses.filter(s => s === 201)).toHaveLength(1);
        expect(statuses.filter(s => s === 409)).toHaveLength(4);
        expect(await prisma.holiday.count()).toBe(1);
    });

    it('incluir ao mesmo tempo numa data arquivada: um desarquiva, os outros recebem 409', async () => {
        const id = (
            (await create({ date: '2026-12-24', name: 'Véspera' }).expect(201)).body as HolidayBody
        ).id as string;
        await action(id, 'archive').expect(200);
        const results = await Promise.all(
            Array.from({ length: 5 }, (_, i) =>
                create({ date: '2026-12-24', name: `Véspera ${i}` }),
            ),
        );
        const statuses = results.map(r => r.status).sort();
        expect(statuses.filter(s => s === 201)).toHaveLength(1);
        expect(statuses.filter(s => s === 409)).toHaveLength(4);
        expect(await prisma.holiday.count()).toBe(1);
    });

    it('renomear e arquivar ao mesmo tempo mantém as duas mudanças', async () => {
        for (let round = 0; round < 5; round += 1) {
            await resetDatabase(prisma);
            const id = (
                (await create({ date: '2026-12-24', name: 'Véspera' }).expect(201))
                    .body as HolidayBody
            ).id as string;
            await Promise.all([
                http()
                    .patch(`/api/v1/holidays/${id}`)
                    .set('Authorization', owner)
                    .send({ name: 'Véspera de Natal' })
                    .expect(200),
                action(id, 'archive').expect(200),
            ]);
            expect(await prisma.holiday.findUniqueOrThrow({ where: { id } })).toMatchObject({
                name: 'Véspera de Natal',
                archivedAt: expect.any(Date) as Date,
            });
        }
    });

    it.each([['A'], ['x'.repeat(61)], [''], [42]])(
        'nome inválido (%s) responde 400',
        async name => {
            await create({ date: '2026-12-24', name }).expect(400);
        },
    );

    it.each([['24/12/2026'], ['2026-02-30'], [''], [null], ['1999-12-24'], ['2101-01-20']])(
        'data inválida (%s) responde 400',
        async date => {
            await create({ date, name: 'Véspera' }).expect(400);
        },
    );

    it('estratégia lê, mas recebe 403 nas quatro escritas', async () => {
        const strategy = tokenOf('strategy');
        await list(2026, false, strategy);
        const id = (
            (await create({ date: '2026-12-24', name: 'Véspera' }).expect(201)).body as HolidayBody
        ).id as string;
        await create({ date: '2026-12-23', name: 'Outro' }, strategy).expect(403);
        await http()
            .patch(`/api/v1/holidays/${id}`)
            .set('Authorization', strategy)
            .send({ name: 'Novo nome' })
            .expect(403);
        await action(id, 'archive', strategy).expect(403);
        await action(id, 'unarchive', strategy).expect(403);
    });

    it('id de outra empresa responde 404 e não altera nada; a lista não o mostra', async () => {
        const id = (
            (await create({ date: '2026-12-24', name: 'Véspera' }).expect(201)).body as HolidayBody
        ).id as string;
        const other = tokenOf('owner', { id: OTHER_WORKSPACE_ID, name: 'Outra' });
        await http()
            .patch(`/api/v1/holidays/${id}`)
            .set('Authorization', other)
            .send({ name: 'Invasor' })
            .expect(404);
        await action(id, 'archive', other).expect(404);
        await action(id, 'unarchive', other).expect(404);
        expect((await list(2026, false, other)).some(h => h.id === id)).toBe(false);
        expect(await prisma.holiday.findFirstOrThrow()).toMatchObject({
            name: 'Véspera',
            archivedAt: null,
        });
    });

    it('id que não é UUID responde 400', async () => {
        await action('nao-e-uuid', 'archive').expect(400);
    });
});
