/**
 * Teste e2e das regras de prazo da empresa.
 *
 * @module deadline-rules.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { configureApp } from '@/app.setup.js';
import type { Role } from '@/domain/access/role.js';
import { CLOCK } from '@/domain/clock.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { resetDatabase } from './support/database.js';
import { TEST_WORKSPACE_ID, TEST_WORKSPACE_NAME } from './support/memberships.js';
import { testIssuer } from './support/test-issuer.js';

const OTHER_WORKSPACE_ID = '9c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e5f';
const FRIDAY_17_30 = new Date('2026-12-11T20:30:00.000Z');

type RuleBody = {
    id: string;
    name: string;
    event: string;
    eventLabel: string;
    offset: number;
    unit: string;
    role: string;
    active: boolean;
    version: number;
    archivedAt: string | null;
    exampleDueAt: string;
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

describe('Rotas /deadline-rules', () => {
    let app: NestExpressApplication;
    let prisma: PrismaService;
    const http = () => request(app.getHttpServer());
    const owner = tokenOf('owner');
    const other = tokenOf('owner', { id: OTHER_WORKSPACE_ID, name: 'Outra' });

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
            .overrideProvider(CLOCK)
            .useValue({ now: () => FRIDAY_17_30 })
            .compile();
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

    const list = async (token = owner, archived = false) =>
        (
            (
                await http()
                    .get(`/api/v1/deadline-rules?archived=${archived}`)
                    .set('Authorization', token)
                    .expect(200)
            ).body as { rules: RuleBody[] }
        ).rules;

    const create = (body: object, token = owner) =>
        http().post('/api/v1/deadline-rules').set('Authorization', token).send(body);

    const patch = (id: string, body: object, token = owner) =>
        http().patch(`/api/v1/deadline-rules/${id}`).set('Authorization', token).send(body);

    const action = (id: string, name: 'archive' | 'unarchive', token = owner) =>
        http().post(`/api/v1/deadline-rules/${id}/${name}`).set('Authorization', token);

    const stalled = async () => (await list()).find(r => r.event === 'campaign_stalled')!;

    const lembrete = {
        name: 'Lembrete de passagem',
        event: 'handoff_new',
        offset: 2,
        unit: 'business_days',
        role: 'sales',
    };

    it('empresa nova tem as 2 regras iniciais (mesmo instante: ordem de nome), com o vencimento de exemplo pelo calendário', async () => {
        const rules = await list();
        expect(rules.map(({ id: _id, ...rest }) => rest)).toEqual([
            {
                name: 'Campanha parada',
                event: 'campaign_stalled',
                eventLabel: 'Campanha parada',
                offset: 1,
                unit: 'business_hours',
                role: 'performance',
                active: true,
                version: 0,
                archivedAt: null,
                exampleDueAt: '2026-12-14T11:30:00.000Z',
            },
            {
                name: 'Passagem nova sem atendimento',
                event: 'handoff_new',
                eventLabel: 'Passagem nova sem atendimento',
                offset: 2,
                unit: 'business_hours',
                role: 'strategy',
                active: true,
                version: 0,
                archivedAt: null,
                exampleDueAt: '2026-12-14T12:30:00.000Z',
            },
        ]);
    });

    it('GET /events traz o catálogo com rótulo e unidades', async () => {
        const res = await http()
            .get('/api/v1/deadline-rules/events')
            .set('Authorization', tokenOf('sales'))
            .expect(200);
        expect(res.body).toEqual({
            events: [
                {
                    code: 'handoff_new',
                    label: 'Passagem nova sem atendimento',
                    units: ['business_hours', 'business_days'],
                },
                {
                    code: 'campaign_stalled',
                    label: 'Campanha parada',
                    units: ['business_hours', 'business_days'],
                },
            ],
        });
    });

    it('proprietário cadastra regra: nasce na versão 0, auditada como inclusão, e aparece na lista', async () => {
        await list();
        const res = await create(lembrete).expect(201);
        expect(res.body).toMatchObject({
            ...lembrete,
            eventLabel: 'Passagem nova sem atendimento',
            active: true,
            version: 0,
            archivedAt: null,
            exampleDueAt: '2026-12-15T20:30:00.000Z',
        });
        const id = (res.body as RuleBody).id;
        expect((await list()).map(r => r.id)).toContain(id);
        expect(await prisma.settingVersion.count()).toBe(0);
        const audit = await prisma.auditLog.findFirstOrThrow({
            where: { entity: 'deadline_rule', entityId: id },
        });
        expect(audit).toMatchObject({ action: 'insert', workspaceId: TEST_WORKSPACE_ID });

        const history = await http()
            .get(`/api/v1/config-versions/deadline_rule:${id}`)
            .set('Authorization', owner)
            .expect(200);
        expect(
            (history.body as { versions: { version: number; value: unknown }[] }).versions,
        ).toEqual([
            expect.objectContaining({
                version: 0,
                value: {
                    name: lembrete.name,
                    offset: 2,
                    unit: 'business_days',
                    role: 'sales',
                    active: true,
                },
            }),
        ]);
    });

    it('offset 0 responde 400; evento fora do catálogo responde 422', async () => {
        await create({ ...lembrete, offset: 0 }).expect(400);
        const res = await create({ ...lembrete, event: 'x' }).expect(422);
        expect(res.body).toMatchObject({ code: 'SETTING_INVALID' });
        expect(await prisma.deadlineRule.count({ where: { name: lembrete.name } })).toBe(0);
    });

    it('unidade que o evento não aceita responde 422 no POST e no PATCH', async () => {
        const res = await create({ ...lembrete, unit: 'calendar_days' }).expect(422);
        expect(res.body).toMatchObject({ code: 'SETTING_INVALID' });
        const rule = await stalled();
        await patch(rule.id, {
            name: rule.name,
            offset: 3,
            unit: 'calendar_days',
            role: rule.role,
            active: true,
            version: 0,
        }).expect(422);
        expect((await stalled()).version).toBe(0);
    });

    it('PATCH grava versão nova e audita; com versão velha responde 409', async () => {
        const rule = await stalled();
        const body = {
            name: 'Campanha sem giro',
            offset: 2,
            unit: 'business_days',
            role: 'owner',
            active: false,
        };
        const res = await patch(rule.id, { ...body, version: 0 }).expect(200);
        expect(res.body).toMatchObject({
            id: rule.id,
            event: 'campaign_stalled',
            ...body,
            version: 1,
        });
        await patch(rule.id, { ...body, offset: 5, version: 0 }).expect(409);
        expect((await stalled()).offset).toBe(2);
        const audit = await prisma.auditLog.findFirstOrThrow({
            where: { entity: 'deadline_rule', entityId: rule.id },
        });
        expect(audit).toMatchObject({ action: 'update' });
    });

    it('PATCH não troca o evento: campo event no corpo responde 400', async () => {
        const rule = await stalled();
        await patch(rule.id, {
            name: rule.name,
            event: 'handoff_new',
            offset: 1,
            unit: 'business_hours',
            role: rule.role,
            active: true,
            version: 0,
        }).expect(400);
    });

    it('restaurar a versão 1 devolve o valor daquela versão; a versão 0 volta à regra inicial', async () => {
        const rule = await stalled();
        const base = { name: rule.name, unit: 'business_hours', role: rule.role, active: true };
        await patch(rule.id, { ...base, offset: 4, version: 0 }).expect(200);
        await patch(rule.id, { ...base, offset: 8, version: 1 }).expect(200);
        await http()
            .post(`/api/v1/config-versions/deadline_rule:${rule.id}/1/restore`)
            .set('Authorization', owner)
            .send({ version: 2 })
            .expect(200);
        expect(await stalled()).toMatchObject({ offset: 4, version: 3 });
        await http()
            .post(`/api/v1/config-versions/deadline_rule:${rule.id}/0/restore`)
            .set('Authorization', owner)
            .send({ version: 3 })
            .expect(200);
        expect(await stalled()).toMatchObject({
            name: 'Campanha parada',
            offset: 1,
            unit: 'business_hours',
            role: 'performance',
            active: true,
            version: 4,
        });
    });

    it('regra de outra empresa responde 404 no PATCH, no histórico, na restauração e no arquivamento', async () => {
        const rule = await stalled();
        await list(other);
        await patch(
            rule.id,
            {
                name: 'Invasor',
                offset: 1,
                unit: 'business_hours',
                role: 'owner',
                active: true,
                version: 0,
            },
            other,
        ).expect(404);
        await http()
            .get(`/api/v1/config-versions/deadline_rule:${rule.id}`)
            .set('Authorization', other)
            .expect(404);
        await http()
            .post(`/api/v1/config-versions/deadline_rule:${rule.id}/0/restore`)
            .set('Authorization', other)
            .send({ version: 0 })
            .expect(404);
        await action(rule.id, 'archive', other).expect(404);
        await action(rule.id, 'unarchive', other).expect(404);
        expect(await stalled()).toMatchObject({
            name: 'Campanha parada',
            version: 0,
            archivedAt: null,
        });
        expect((await list(other)).some(r => r.id === rule.id)).toBe(false);
        expect(await prisma.settingVersion.count()).toBe(0);
        expect(await prisma.auditLog.count({ where: { entity: 'deadline_rule' } })).toBe(0);
    });

    it('arquiva e desarquiva com auditoria e sem versão; a arquivada mantém o histórico', async () => {
        const rule = await stalled();
        const archived = await action(rule.id, 'archive').expect(200);
        expect((archived.body as RuleBody).archivedAt).not.toBeNull();
        expect((await list()).some(r => r.id === rule.id)).toBe(false);
        expect((await list(owner, true)).map(r => r.id)).toEqual([rule.id]);
        await http()
            .get(`/api/v1/config-versions/deadline_rule:${rule.id}`)
            .set('Authorization', owner)
            .expect(200);

        const back = await action(rule.id, 'unarchive').expect(200);
        expect(back.body).toMatchObject({ id: rule.id, archivedAt: null, version: 0 });
        expect(await prisma.settingVersion.count()).toBe(0);
        const audits = await prisma.auditLog.findMany({
            where: { entity: 'deadline_rule', entityId: rule.id },
            orderBy: { id: 'asc' },
        });
        expect(audits.map(a => a.action)).toEqual(['update', 'update']);
    });

    it('estratégia lê, mas recebe 403 nas quatro escritas', async () => {
        const strategy = tokenOf('strategy');
        const rule = (await list(strategy))[0];
        await create(lembrete, strategy).expect(403);
        await patch(
            rule.id,
            {
                name: rule.name,
                offset: 1,
                unit: 'business_hours',
                role: 'owner',
                active: true,
                version: 0,
            },
            strategy,
        ).expect(403);
        await action(rule.id, 'archive', strategy).expect(403);
        await action(rule.id, 'unarchive', strategy).expect(403);
    });

    it('id que não é UUID responde 400', async () => {
        await action('nao-e-uuid', 'archive').expect(400);
    });
});
