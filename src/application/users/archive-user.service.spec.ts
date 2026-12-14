/**
 * Testes do arquivamento de pessoas.
 *
 * @module archive-user.service.spec
 * @author presencia.com.br
 */
import { ArchiveUserService } from '@/application/users/archive-user.service.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import type { IProductMembership } from '@/domain/workspaces/product-membership.gateway.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';

const now = new Date('2026-12-14T12:00:00.000Z');

async function setup() {
    const repo = new InMemoryProfileRepository();
    const unitOfWork = new InMemoryUnitOfWork(repo);
    const membership = { sync: vi.fn().mockResolvedValue(undefined) } satisfies IProductMembership;
    const service = new ArchiveUserService(repo, unitOfWork, membership, { now: () => now });
    for (const [id, roles] of [
        ['admin-1', ['admin']],
        ['p1', ['sales']],
    ] as const) {
        await repo.insert(
            Profile.preRegister({
                id,
                email: `${id}@x.com`,
                name: id,
                roles: [...roles],
                firebaseUid: `fb-${id}`,
                now,
            }),
        );
    }
    return { repo, service, audit: unitOfWork.audit, membership };
}

describe('ArchiveUserService', () => {
    it('RF-061: arquiva, audita e tira a pessoa da lista de membros', async () => {
        const { repo, service, audit, membership } = await setup();
        const result = await service.execute('admin-1', 'p1');
        expect(result.archivedAt).toEqual(now);
        expect((await repo.findById('p1'))?.archivedAt).toEqual(now);
        expect(audit.entries).toHaveLength(1);
        expect(audit.entries[0]).toMatchObject({
            actorId: 'admin-1',
            entityId: 'p1',
            action: 'update',
        });
        expect(membership.sync).toHaveBeenCalledWith('fb-p1', null);
    });

    it('RN-007: o admin não se arquiva, sem gravar, auditar nem sincronizar', async () => {
        const { repo, service, audit, membership } = await setup();
        await expect(service.execute('admin-1', 'admin-1')).rejects.toMatchObject({
            code: 'CONFLICT',
        });
        expect((await repo.findById('admin-1'))?.archivedAt).toBeNull();
        expect(audit.entries).toHaveLength(0);
        expect(membership.sync).not.toHaveBeenCalled();
    });

    it('perfil inexistente responde NOT_FOUND', async () => {
        const { service } = await setup();
        await expect(service.execute('admin-1', 'nada')).rejects.toMatchObject({
            code: 'NOT_FOUND',
        });
    });
});
