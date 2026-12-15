/**
 * Testes da edição de acessos de uma pessoa.
 *
 * @module update-user-access.service.spec
 * @author presencia.com.br
 */
import { UpdateUserAccessService } from '@/application/users/update-user-access.service.js';
import type { IProductMembership } from '@/domain/workspaces/product-membership.gateway.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';
import { seedTeam } from '@test/support/seed-team.js';

const now = new Date('2026-12-14T12:00:00.000Z');

async function setup() {
    const repo = new InMemoryProfileRepository();
    const unitOfWork = new InMemoryUnitOfWork(repo);
    const membership = { sync: vi.fn().mockResolvedValue(undefined) } satisfies IProductMembership;
    const service = new UpdateUserAccessService(repo, unitOfWork, membership, { now: () => now });
    await seedTeam(repo, now);
    return { repo, service, audit: unitOfWork.audit, membership };
}

describe('UpdateUserAccessService', () => {
    it('RF-009: troca papéis, ativo e telas ocultas e audita o antes e o depois', async () => {
        const { repo, service, audit, membership } = await setup();
        const result = await service.execute('owner-1', 'p1', {
            roles: ['strategy'],
            active: true,
            hiddenScreens: ['financial'],
        });
        expect(result.roles).toEqual(['strategy']);
        const saved = await repo.findById('p1');
        expect(saved?.toProps()).toMatchObject({
            roles: ['strategy'],
            hiddenScreens: ['financial'],
        });
        expect(audit.entries).toHaveLength(1);
        expect(audit.entries[0]).toMatchObject({
            actorId: 'owner-1',
            origin: 'user',
            entity: 'profiles',
            entityId: 'p1',
            action: 'update',
        });
        expect(audit.entries[0]?.before).toMatchObject({ roles: ['sales'] });
        expect(audit.entries[0]?.after).toMatchObject({ roles: ['strategy'] });
        expect(membership.sync).toHaveBeenCalledWith('fb-p1', 'strategy');
    });

    it('desativar tira a pessoa da lista de membros da NODU', async () => {
        const { service, membership } = await setup();
        await service.execute('owner-1', 'p1', {
            roles: ['sales'],
            active: false,
            hiddenScreens: [],
        });
        expect(membership.sync).toHaveBeenCalledWith('fb-p1', null);
    });

    it('RN-007: o proprietário não tira o próprio papel owner', async () => {
        const { service } = await setup();
        await expect(
            service.execute('owner-1', 'owner-1', {
                roles: ['sales'],
                active: true,
                hiddenScreens: [],
            }),
        ).rejects.toMatchObject({
            code: 'CONFLICT',
            message: 'Você não pode tirar o seu próprio acesso de proprietário.',
        });
    });

    it('RN-007: o proprietário não se desativa', async () => {
        const { service } = await setup();
        await expect(
            service.execute('owner-1', 'owner-1', {
                roles: ['owner'],
                active: false,
                hiddenScreens: [],
            }),
        ).rejects.toMatchObject({ code: 'CONFLICT' });
    });

    it('RN-007: recusa sem gravar, sem auditar e sem sincronizar o membro', async () => {
        const { repo, service, audit, membership } = await setup();
        const before = (await repo.findById('owner-1'))?.toProps();
        await expect(
            service.execute('owner-1', 'owner-1', { roles: [], active: true, hiddenScreens: [] }),
        ).rejects.toMatchObject({ code: 'CONFLICT' });
        expect((await repo.findById('owner-1'))?.toProps()).toEqual(before);
        expect(audit.entries).toHaveLength(0);
        expect(membership.sync).not.toHaveBeenCalled();
    });

    it('perfil inexistente responde NOT_FOUND', async () => {
        const { service } = await setup();
        await expect(
            service.execute('owner-1', 'nada', { roles: [], active: true, hiddenScreens: [] }),
        ).rejects.toMatchObject({ code: 'NOT_FOUND', message: 'Pessoa não encontrada.' });
    });

    it('telas ocultas repetidas são gravadas uma vez só', async () => {
        const { repo, service } = await setup();
        await service.execute('owner-1', 'p1', {
            roles: ['sales'],
            active: true,
            hiddenScreens: ['financial', 'traffic', 'financial'],
        });
        expect((await repo.findById('p1'))?.hiddenScreens).toEqual(['financial', 'traffic']);
    });
});
