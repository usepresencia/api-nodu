/**
 * Teste de integração do prune dos eventos aplicados, com o SQL real no PostgreSQL.
 *
 * @module access-event-repository.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { AccessEventPrismaRepository } from '@/infrastructure/persistence/access-event.prisma.repository.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Test, type TestingModule } from '@nestjs/testing';
import { OTHER_WS, WS } from '@test/support/workspaces.js';
import { resetDatabase } from './support/database.js';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const at = (iso: string) => new Date(`${iso}.000Z`);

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
