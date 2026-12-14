/**
 * Testes da restauração de pessoas arquivadas.
 *
 * @module restore-user.service.spec
 * @author presencia.com.br
 */
import { RestoreUserService } from '@/application/users/restore-user.service.js';
import type { IProductMembership } from '@/domain/workspaces/product-membership.gateway.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';
import { seedTeam } from '@test/support/seed-team.js';

const now = new Date('2026-12-14T12:00:00.000Z');

async function setup() {
    const repo = new InMemoryProfileRepository();
    const unitOfWork = new InMemoryUnitOfWork(repo);
    const membership = { sync: vi.fn().mockResolvedValue(undefined) } satisfies IProductMembership;
    const service = new RestoreUserService(repo, unitOfWork, membership, { now: () => now });
    await seedTeam(repo, now);
    return { repo, service, audit: unitOfWork.audit, membership };
}

describe('RestoreUserService', () => {
    it('RF-061: restaurar devolve a pessoa à lista e regrava o membro', async () => {
        const { repo, service, audit, membership } = await setup();
        const archived = (await repo.findById('p1'))!;
        archived.archive(now);
        await repo.save(archived);

        const result = await service.execute('admin-1', 'p1');
        expect(result.archivedAt).toBeNull();
        expect((await repo.findById('p1'))?.archivedAt).toBeNull();
        expect(audit.entries).toHaveLength(1);
        expect(audit.entries[0]).toMatchObject({
            actorId: 'admin-1',
            entityId: 'p1',
            action: 'update',
        });
        expect(membership.sync).toHaveBeenCalledWith('fb-p1', 'sales');
    });

    it('perfil inexistente responde NOT_FOUND', async () => {
        const { service } = await setup();
        await expect(service.execute('admin-1', 'nada')).rejects.toMatchObject({
            code: 'NOT_FOUND',
        });
    });

    it('restaurar quem não está arquivado não audita nem sincroniza', async () => {
        const { service, audit, membership } = await setup();
        const result = await service.execute('admin-1', 'p1');
        expect(result.archivedAt).toBeNull();
        expect(audit.entries).toHaveLength(0);
        expect(membership.sync).not.toHaveBeenCalled();
    });

    it('restaurar pessoa ainda inativa a mantém fora da lista de membros', async () => {
        const { repo, service, membership } = await setup();
        const person = (await repo.findById('p1'))!;
        person.updateAccess({ roles: ['sales'], active: false, hiddenScreens: [] }, now);
        person.archive(now);
        await repo.save(person);

        await service.execute('admin-1', 'p1');
        expect(membership.sync).toHaveBeenCalledWith('fb-p1', null);
    });
});
