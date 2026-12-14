/**
 * Testes da troca do nome do próprio perfil.
 *
 * @module rename-own-profile.service.spec
 * @author presencia.com.br
 */
import { RenameOwnProfileService } from '@/application/profiles/rename-own-profile.service.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';

const created = new Date('2026-12-14T12:00:00.000Z');
const now = new Date('2026-12-15T12:00:00.000Z');

async function setup() {
    const repo = new InMemoryProfileRepository();
    await repo.save(
        Profile.create({
            id: 'p1',
            authSub: 's',
            firebaseUid: null,
            email: 'a@x.com',
            name: 'Ana',
            roles: [],
            now: created,
        }),
    );
    return { repo, service: new RenameOwnProfileService(repo, { now: () => now }) };
}

describe('RenameOwnProfileService', () => {
    it('RN-006: a pessoa renomeia o próprio perfil', async () => {
        const { repo, service } = await setup();
        const profile = await service.execute('p1', ' Ana Paula ');
        expect(profile.name).toBe('Ana Paula');
        expect((await repo.findById('p1'))?.toProps()).toMatchObject({
            name: 'Ana Paula',
            updatedAt: now,
        });
    });

    it('RN-006: nome inválido não grava nada', async () => {
        const { repo, service } = await setup();
        await expect(service.execute('p1', 'A')).rejects.toMatchObject({
            code: 'PROFILE_NAME_INVALID',
        });
        expect((await repo.findById('p1'))?.name).toBe('Ana');
    });

    it('perfil inexistente responde NOT_FOUND', async () => {
        const { service } = await setup();
        await expect(service.execute('outro', 'Ana')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    });
});
