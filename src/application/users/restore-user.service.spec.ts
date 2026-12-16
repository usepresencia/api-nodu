/**
 * Testes da restauração de pessoas arquivadas.
 *
 * @module restore-user.service.spec
 * @author presencia.com.br
 */
import { RestoreUserService } from '@/application/users/restore-user.service.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';
import { seedTeam } from '@test/support/seed-team.js';
import { WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-14T12:00:00.000Z');

async function setup() {
    const repo = new InMemoryProfileRepository();
    const unitOfWork = new InMemoryUnitOfWork(repo);
    const service = new RestoreUserService(repo, unitOfWork, { now: () => now });
    await seedTeam(repo, WS, now);
    return { repo, service, audit: unitOfWork.audit };
}

describe('RestoreUserService', () => {
    it('RF-061: restaurar devolve a pessoa à lista', async () => {
        const { repo, service, audit } = await setup();
        const archived = (await repo.findById(WS, 'p1'))!;
        archived.archive(now);
        await repo.save(WS, archived);

        const result = await service.execute(WS, 'owner-1', 'p1');
        expect(result.archivedAt).toBeNull();
        expect((await repo.findById(WS, 'p1'))?.archivedAt).toBeNull();
        expect(audit.entries).toHaveLength(1);
        expect(audit.entries[0]).toMatchObject({
            actorId: 'owner-1',
            entityId: 'p1',
            action: 'update',
        });
    });

    it('perfil inexistente responde NOT_FOUND', async () => {
        const { service } = await setup();
        await expect(service.execute(WS, 'owner-1', 'nada')).rejects.toMatchObject({
            code: 'NOT_FOUND',
        });
    });

    it('restaurar quem não está arquivado não audita', async () => {
        const { service, audit } = await setup();
        const result = await service.execute(WS, 'owner-1', 'p1');
        expect(result.archivedAt).toBeNull();
        expect(audit.entries).toHaveLength(0);
    });
});
