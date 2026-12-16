/**
 * Testes da troca do nome do próprio perfil.
 *
 * @module rename-own-profile.service.spec
 * @author presencia.com.br
 */
import { RenameOwnProfileService } from '@/application/profiles/rename-own-profile.service.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';
import { WS } from '@test/support/workspaces.js';

const created = new Date('2026-12-14T12:00:00.000Z');
const now = new Date('2026-12-15T12:00:00.000Z');

async function setup() {
    const repo = new InMemoryProfileRepository();
    await repo.save(
        WS,
        Profile.create({
            id: 'p1',
            workspaceId: WS,
            authSub: 's',
            firebaseUid: null,
            email: 'a@x.com',
            name: 'Ana',
            roles: [],
            now: created,
        }),
    );
    const unitOfWork = new InMemoryUnitOfWork(repo);
    const service = new RenameOwnProfileService(repo, unitOfWork, { now: () => now });
    return { repo, service, audit: unitOfWork.audit };
}

describe('RenameOwnProfileService', () => {
    it('RN-006: a pessoa renomeia o próprio perfil', async () => {
        const { repo, service } = await setup();
        const profile = await service.execute(WS, 'p1', ' Ana Paula ');
        expect(profile.name).toBe('Ana Paula');
        expect((await repo.findById(WS, 'p1'))?.toProps()).toMatchObject({
            name: 'Ana Paula',
            updatedAt: now,
        });
    });

    it('RF-022: renomear grava update com antes e depois', async () => {
        const { service, audit } = await setup();
        await service.execute(WS, 'p1', 'Ana Souza');
        expect(audit.entries).toHaveLength(1);
        expect(audit.entries[0]).toMatchObject({
            actorId: 'p1',
            origin: 'user',
            entity: 'profiles',
            entityId: 'p1',
            action: 'update',
            before: { name: 'Ana' },
            after: { name: 'Ana Souza' },
        });
    });

    it('RN-006: nome inválido não grava nada', async () => {
        const { repo, service, audit } = await setup();
        await expect(service.execute(WS, 'p1', 'A')).rejects.toMatchObject({
            code: 'PROFILE_NAME_INVALID',
        });
        expect((await repo.findById(WS, 'p1'))?.name).toBe('Ana');
        expect(audit.entries).toEqual([]);
    });

    it('perfil inexistente responde NOT_FOUND', async () => {
        const { service } = await setup();
        await expect(service.execute(WS, 'outro', 'Ana')).rejects.toMatchObject({
            code: 'NOT_FOUND',
        });
    });
});
