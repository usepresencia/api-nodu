/**
 * Testes da edição de acessos de uma pessoa.
 *
 * @module update-user-access.service.spec
 * @author presencia.com.br
 */
import { UpdateUserAccessService } from '@/application/users/update-user-access.service.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';
import { seedTeam } from '@test/support/seed-team.js';
import { WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-14T12:00:00.000Z');

async function setup() {
    const repo = new InMemoryProfileRepository();
    const unitOfWork = new InMemoryUnitOfWork(repo);
    const service = new UpdateUserAccessService(repo, unitOfWork, { now: () => now });
    await seedTeam(repo, WS, now);
    return { repo, service, audit: unitOfWork.audit };
}

describe('UpdateUserAccessService', () => {
    it('RF-009: troca papéis e telas ocultas e audita o antes e o depois', async () => {
        const { repo, service, audit } = await setup();
        const result = await service.execute(WS, 'owner-1', 'p1', {
            roles: ['strategy'],
            hiddenScreens: ['financial'],
        });
        expect(result.roles).toEqual(['strategy']);
        const saved = await repo.findById(WS, 'p1');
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
    });

    it('RN-007: o proprietário não tira o próprio papel owner', async () => {
        const { service } = await setup();
        await expect(
            service.execute(WS, 'owner-1', 'owner-1', {
                roles: ['sales'],
                hiddenScreens: [],
            }),
        ).rejects.toMatchObject({
            code: 'CONFLICT',
            message: 'Você não pode tirar o seu próprio acesso de proprietário.',
        });
    });

    it('a situação ativa não muda por aqui: ela vem do login central', async () => {
        const { repo, service } = await setup();
        const target = (await repo.findById(WS, 'p1'))!;
        target.changeAccess({ roles: ['sales'], hiddenScreens: [] }, now);
        target.deactivate(now);
        await repo.save(WS, target);
        await service.execute(WS, 'owner-1', 'p1', { roles: ['strategy'], hiddenScreens: [] });
        expect((await repo.findById(WS, 'p1'))?.toProps()).toMatchObject({
            roles: ['strategy'],
            active: false,
        });
    });

    it('RN-007: recusa sem gravar e sem auditar', async () => {
        const { repo, service, audit } = await setup();
        const before = (await repo.findById(WS, 'owner-1'))?.toProps();
        await expect(
            service.execute(WS, 'owner-1', 'owner-1', { roles: [], hiddenScreens: [] }),
        ).rejects.toMatchObject({ code: 'CONFLICT' });
        expect((await repo.findById(WS, 'owner-1'))?.toProps()).toEqual(before);
        expect(audit.entries).toHaveLength(0);
    });

    it('perfil inexistente responde NOT_FOUND', async () => {
        const { service } = await setup();
        await expect(
            service.execute(WS, 'owner-1', 'nada', { roles: [], hiddenScreens: [] }),
        ).rejects.toMatchObject({ code: 'NOT_FOUND', message: 'Pessoa não encontrada.' });
    });

    it('telas ocultas repetidas são gravadas uma vez só', async () => {
        const { repo, service } = await setup();
        await service.execute(WS, 'owner-1', 'p1', {
            roles: ['sales'],
            hiddenScreens: ['financial', 'traffic', 'financial'],
        });
        expect((await repo.findById(WS, 'p1'))?.hiddenScreens).toEqual(['financial', 'traffic']);
    });
});
