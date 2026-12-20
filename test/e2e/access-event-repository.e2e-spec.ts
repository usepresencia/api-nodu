/**
 * Teste de integração do prune dos eventos aplicados, com o SQL real no PostgreSQL.
 *
 * @module access-event-repository.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { ApplyAccessEventService } from '@/application/access/apply-access-event.service.js';
import { ProvisionProfileService } from '@/application/profiles/provision-profile.service.js';
import type { AccessEvent } from '@/domain/access/access-event.js';
import type { IUnitOfWork } from '@/domain/repositories/unit-of-work.interface.js';
import { AccessEventPrismaRepository } from '@/infrastructure/persistence/access-event.prisma.repository.js';
import { PrismaUnitOfWork } from '@/infrastructure/persistence/prisma-unit-of-work.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { ProfilePrismaRepository } from '@/infrastructure/persistence/profile.prisma.repository.js';
import { Test, type TestingModule } from '@nestjs/testing';
import { OTHER_WS, WS } from '@test/support/workspaces.js';
import { accessEvent } from './support/access-webhook.js';
import { resetDatabase } from './support/database.js';
import { TEST_WORKSPACE_ID } from './support/memberships.js';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const at = (iso: string) => new Date(`${iso}.000Z`);

/** Barreira liberada explicitamente pelo teste. */
function barrier() {
    let resolve!: () => void;
    const promise = new Promise<void>(done => {
        resolve = done;
    });
    return { promise, resolve };
}

describe('AccessEventPrismaRepository.prune', () => {
    let moduleRef: TestingModule;
    let prisma: PrismaService;
    let repo: AccessEventPrismaRepository;

    beforeAll(async () => {
        moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        await moduleRef.init();
        prisma = moduleRef.get(PrismaService);
        repo = new AccessEventPrismaRepository(prisma);
    });

    beforeEach(async () => {
        await resetDatabase(prisma);
    });

    afterAll(async () => {
        await moduleRef.close();
    });

    it.each([
        { active: true, latestFirst: false },
        { active: false, latestFirst: false },
        { active: true, latestFirst: true },
        { active: false, latestFirst: true },
    ])('ordena eventos concorrentes %j', async ({ active, latestFirst }) => {
        const gate = barrier();
        const entered = barrier();
        const base = new PrismaUnitOfWork(prisma);
        const delayed: IUnitOfWork = {
            run: (work, identity) =>
                base.run(async repos => {
                    const find = repos.profiles.findByAuthSub.bind(repos.profiles);
                    repos.profiles.findByAuthSub = async (...args) => {
                        entered.resolve();
                        await gate.promise;
                        return find(...args);
                    };
                    return work(repos);
                }, identity),
        };
        const event = (enabled: boolean, minute: number) =>
            accessEvent({
                type: enabled ? 'access.granted' : 'access.revoked',
                status: enabled ? 'active' : 'disabled',
                occurredAt: new Date(Date.UTC(2026, 11, 20, 10, minute)),
            }) as AccessEvent;
        const clock = { now: () => new Date('2026-12-20T11:00:00Z') };
        const first = new ApplyAccessEventService(delayed, clock).apply(
            event(latestFirst ? active : !active, latestFirst ? 2 : 1),
        );
        await entered.promise;
        const second = new ApplyAccessEventService(base, clock).apply(
            event(latestFirst ? !active : active, latestFirst ? 1 : 2),
        );
        try {
            const deadline = Date.now() + 2000;
            let waiting = false;
            while (!waiting && Date.now() < deadline) {
                const rows = await prisma.$queryRaw<{ waiting: boolean }[]>`
                    SELECT EXISTS (SELECT 1 FROM pg_locks
                        WHERE locktype = 'advisory' AND NOT granted
                          AND database = (SELECT oid FROM pg_database WHERE datname = current_database())) AS waiting`;
                waiting = rows[0].waiting;
            }
            expect(waiting).toBe(true);
        } finally {
            gate.resolve();
        }
        await Promise.all([first, second]);
        const profile = await prisma.profile.findFirst();
        expect(profile?.active ?? false).toBe(active);
        expect(await prisma.accessEventApplied.count()).toBe(2);
        expect(await prisma.auditLog.count()).toBe(latestFirst ? (active ? 1 : 0) : active ? 1 : 2);
    });

    it.each([true, false])(
        'coordena primeiro login e revogação sem perfil; login primeiro=%s',
        async loginFirst => {
            const gate = barrier();
            const entered = barrier();
            const base = new PrismaUnitOfWork(prisma);
            const delayed: IUnitOfWork = {
                run: (work, identity) =>
                    base.run(async repos => {
                        const find = repos.profiles.findByAuthSub.bind(repos.profiles);
                        let paused = false;
                        repos.profiles.findByAuthSub = async (...args) => {
                            if (!paused) {
                                paused = true;
                                entered.resolve();
                                await gate.promise;
                            }
                            return find(...args);
                        };
                        return work(repos);
                    }, identity),
            };
            const clock = { now: () => new Date('2026-12-20T11:00:00Z') };
            const revoke = (uow: IUnitOfWork) =>
                new ApplyAccessEventService(uow, clock).apply(
                    accessEvent({
                        type: 'access.revoked',
                        status: 'disabled',
                        occurredAt: clock.now(),
                    }) as AccessEvent,
                );
            const login = (uow: IUnitOfWork) =>
                new ProvisionProfileService(
                    new ProfilePrismaRepository(prisma),
                    uow,
                    clock,
                ).execute(
                    {
                        sub: 'identity-nova',
                        email: 'nova@presencia.com.br',
                        emailVerified: true,
                        name: 'Nova Pessoa',
                        issuedAt: new Date('2026-12-20T10:00:00Z'),
                        memberships: [
                            { companyId: TEST_WORKSPACE_ID, role: 'sales', name: 'Empresa' },
                        ],
                    },
                    TEST_WORKSPACE_ID,
                );
            const first = loginFirst ? login(delayed) : revoke(delayed);
            await entered.promise;
            const second = loginFirst ? revoke(base) : login(base);
            const settled = Promise.allSettled([first, second]);
            try {
                const deadline = Date.now() + 2000;
                let waiting = false;
                while (!waiting && Date.now() < deadline) {
                    const rows = await prisma.$queryRaw<{ waiting: boolean }[]>`
                    SELECT EXISTS (SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND NOT granted
                    AND database = (SELECT oid FROM pg_database WHERE datname = current_database())) AS waiting`;
                    waiting = rows[0].waiting;
                }
                expect(waiting).toBe(true);
            } finally {
                gate.resolve();
            }
            const outcomes = await settled;
            expect(outcomes[0].status).toBe('fulfilled');
            expect(outcomes[1].status).toBe(loginFirst ? 'fulfilled' : 'rejected');
            const profile = await prisma.profile.findFirst();
            expect(profile?.active ?? false).toBe(false);
            expect(await prisma.accessEventApplied.count()).toBe(1);
            expect(await prisma.auditLog.count()).toBe(loginFirst ? 2 : 0);
        },
    );

    const seed = (rows: [number, string, string, string][]) =>
        prisma.accessEventApplied.createMany({
            data: rows.map(([n, workspaceId, identityId, occurredAt]) => ({
                eventId: id(n),
                workspaceId,
                identityId,
                occurredAt: at(occurredAt),
            })),
        });
    const remaining = async () =>
        (await prisma.accessEventApplied.findMany({ orderBy: { eventId: 'asc' } })).map(
            r => r.eventId,
        );

    it('apaga os antigos de todas as empresas e mantém o mais recente de cada (empresa, pessoa)', async () => {
        await seed([
            [1, WS, 'p1', '2026-10-01T08:00:00'],
            [2, WS, 'p1', '2026-10-01T09:00:00'],
            [3, WS, 'p1', '2026-12-01T09:00:00'],
            [4, OTHER_WS, 'p1', '2026-10-02T08:00:00'],
            [5, OTHER_WS, 'p1', '2026-10-02T09:00:00'],
            [6, OTHER_WS, 'p2', '2026-10-02T07:00:00'],
        ]);
        const removed = await repo.prune(at('2026-11-01T00:00:00'));
        // Fica: o recente de WS/p1, o mais novo (mesmo antigo) de OTHER/p1 e o único de OTHER/p2.
        expect(await remaining()).toEqual([id(3), id(5), id(6)]);
        expect(removed).toBe(3);
    });

    it('com o mesmo instante, fica o de maior event_id', async () => {
        await seed([
            [7, WS, 'p1', '2026-10-01T08:00:00'],
            [8, WS, 'p1', '2026-10-01T08:00:00'],
        ]);
        await repo.prune(at('2026-11-01T00:00:00'));
        expect(await remaining()).toEqual([id(8)]);
    });

    it('não apaga linha recente nem a mesma pessoa em outra empresa por causa da primeira', async () => {
        await seed([
            [9, WS, 'p1', '2026-12-01T08:00:00'],
            [10, OTHER_WS, 'p1', '2026-10-01T08:00:00'],
        ]);
        expect(await repo.prune(at('2026-11-01T00:00:00'))).toBe(0);
        expect(await remaining()).toEqual([id(9), id(10)]);
    });
    it('desfaz a limpeza se a transação falha', async () => {
        await seed([
            [1, WS, 'p1', '2026-10-01T08:00:00'],
            [2, WS, 'p1', '2026-10-02T08:00:00'],
        ]);
        await expect(
            prisma.$transaction(async tx => {
                expect(
                    await new AccessEventPrismaRepository(tx).prune(at('2026-11-01T00:00:00')),
                ).toBe(1);
                throw new Error('rollback');
            }),
        ).rejects.toThrow('rollback');
        expect(await remaining()).toEqual([id(1), id(2)]);
    });

    it('limpezas simultâneas preservam o último evento e a retenção', async () => {
        await seed([
            [1, WS, 'p1', '2026-10-01T08:00:00'],
            [2, WS, 'p1', '2026-10-02T08:00:00'],
            [3, OTHER_WS, 'p1', '2026-12-01T08:00:00'],
        ]);
        const counts = await Promise.all(
            [1, 2].map(() =>
                prisma.$transaction(tx =>
                    new AccessEventPrismaRepository(tx).prune(at('2026-11-01T00:00:00')),
                ),
            ),
        );
        expect(counts.reduce((a, b) => a + b, 0)).toBe(1);
        expect(await remaining()).toEqual([id(2), id(3)]);
    });
});
