/**
 * Testes do arquivamento de pessoas.
 *
 * @module archive-user.service.spec
 * @author presencia.com.br
 */
import { ArchiveUserService } from '@/application/users/archive-user.service.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';
import { seedTeam } from '@test/support/seed-team.js';
import { WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-14T12:00:00.000Z');

async function setup() {
    const repo = new InMemoryProfileRepository();
    const unitOfWork = new InMemoryUnitOfWork(repo);
    const service = new ArchiveUserService(repo, unitOfWork, { now: () => now });
    await seedTeam(repo, WS, now);
    return { repo, service, audit: unitOfWork.audit };
}

describe('ArchiveUserService', () => {
    it('RF-061: arquiva e audita', async () => {
        const { repo, service, audit } = await setup();
        const result = await service.execute(WS, 'owner-1', 'p1');
        expect(result.archivedAt).toEqual(now);
        expect((await repo.findById(WS, 'p1'))?.archivedAt).toEqual(now);
        expect(audit.entries).toHaveLength(1);
        expect(audit.entries[0]).toMatchObject({
            actorId: 'owner-1',
            entityId: 'p1',
            action: 'update',
        });
    });

    it('RN-007: o proprietário não se arquiva, sem gravar nem auditar', async () => {
        const { repo, service, audit } = await setup();
        await expect(service.execute(WS, 'owner-1', 'owner-1')).rejects.toMatchObject({
            code: 'CONFLICT',
        });
        expect((await repo.findById(WS, 'owner-1'))?.archivedAt).toBeNull();
        expect(audit.entries).toHaveLength(0);
    });

    it('perfil inexistente responde NOT_FOUND', async () => {
        const { service } = await setup();
        await expect(service.execute(WS, 'owner-1', 'nada')).rejects.toMatchObject({
            code: 'NOT_FOUND',
        });
    });

    it('arquivar quem já está arquivado não muda a data nem audita', async () => {
        const { repo, service, audit } = await setup();
        const earlier = new Date('2026-12-01T12:00:00.000Z');
        const archived = (await repo.findById(WS, 'p1'))!;
        archived.archive(earlier);
        await repo.save(WS, archived);

        const result = await service.execute(WS, 'owner-1', 'p1');
        expect(result.archivedAt).toEqual(earlier);
        expect((await repo.findById(WS, 'p1'))?.archivedAt).toEqual(earlier);
        expect(audit.entries).toHaveLength(0);
    });
});
