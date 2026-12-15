/**
 * Testes da listagem da equipe.
 *
 * @module list-users.service.spec
 * @author presencia.com.br
 */
import { ListUsersService } from '@/application/users/list-users.service.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';

const now = new Date('2026-12-14T12:00:00.000Z');
const make = (id: string, name: string) =>
    Profile.preRegister({
        id,
        email: `${id}@x.com`,
        name,
        roles: [],
        firebaseUid: `fb-${id}`,
        now,
    });

describe('ListUsersService', () => {
    it('RF-010: lista os não arquivados por nome e conta os ativos', async () => {
        const repo = new InMemoryProfileRepository();
        const zeca = make('z', 'Zeca');
        const bia = make('b', 'Bia');
        const inativo = Profile.rehydrate({ ...make('i', 'Caio').toProps(), active: false });
        const arquivado = make('a', 'Ana');
        arquivado.archive(now);
        for (const p of [zeca, bia, inativo, arquivado]) await repo.save(p);

        const result = await new ListUsersService(repo).execute({ archived: false });
        expect(result.users.map(u => u.name)).toEqual(['Bia', 'Caio', 'Zeca']);
        expect(result.activeCount).toBe(2);
    });

    it('RF-010: a lista de arquivados traz só os arquivados e o total de ativos não muda', async () => {
        const repo = new InMemoryProfileRepository();
        const arquivado = make('a', 'Ana');
        arquivado.archive(now);
        await repo.save(arquivado);
        await repo.save(make('b', 'Bia'));

        const result = await new ListUsersService(repo).execute({ archived: true });
        expect(result.users.map(u => u.name)).toEqual(['Ana']);
        expect(result.activeCount).toBe(1);
    });
});
