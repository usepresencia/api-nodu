/**
 * Testes da lista de nomes de perfis.
 *
 * @module list-profile-names.service.spec
 * @author presencia.com.br
 */
import { ListProfileNamesService } from '@/application/profiles/list-profile-names.service.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';

const now = new Date('2026-12-14T12:00:00.000Z');

describe('ListProfileNamesService', () => {
    it('RF-012: devolve id e nome, sem repetir ids', async () => {
        const repo = new InMemoryProfileRepository();
        await repo.save(
            Profile.create({
                id: 'p1',
                authSub: 's',
                firebaseUid: null,
                email: 'a@x.com',
                name: 'Ana',
                roles: [],
                now,
            }),
        );
        const names = await new ListProfileNamesService(repo).execute(['p1', 'p1', 'nada']);
        expect(names).toEqual([{ id: 'p1', name: 'Ana' }]);
    });

    it('recusa mais de 200 ids', async () => {
        const ids = Array.from({ length: 201 }, (_, i) => `id-${i}`);
        await expect(
            new ListProfileNamesService(new InMemoryProfileRepository()).execute(ids),
        ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    });
});
