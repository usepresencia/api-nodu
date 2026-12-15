/**
 * Testes do pré-cadastro de pessoas da equipe.
 *
 * @module register-user.service.spec
 * @author presencia.com.br
 */
import { RegisterUserService } from '@/application/users/register-user.service.js';
import type { IIdentityAccounts } from '@/domain/auth/identity-accounts.gateway.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import type { IProductMembership } from '@/domain/workspaces/product-membership.gateway.js';
import { Logger } from '@nestjs/common';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';

const now = new Date('2026-12-14T12:00:00.000Z');

function setup(ensureAccount = vi.fn().mockResolvedValue({ uid: 'fb-1' })) {
    const repo = new InMemoryProfileRepository();
    const unitOfWork = new InMemoryUnitOfWork(repo);
    const accounts: IIdentityAccounts = { ensureAccount };
    const membership = { sync: vi.fn().mockResolvedValue(undefined) } satisfies IProductMembership;
    const service = new RegisterUserService(repo, unitOfWork, accounts, membership, {
        now: () => now,
    });
    return { repo, service, audit: unitOfWork.audit, ensureAccount, membership };
}

describe('RegisterUserService', () => {
    beforeEach(() => {
        vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    });
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('RF-008: cadastra com a conta do Firebase, audita como insert e grava o membro', async () => {
        const { repo, service, audit, ensureAccount, membership } = setup();
        const profile = await service.execute('owner-1', {
            name: ' Ana ',
            email: 'Ana@X.com',
            roles: ['sales', 'sales'],
        });
        expect(ensureAccount).toHaveBeenCalledWith('ana@x.com', 'Ana');
        expect(profile.toProps()).toMatchObject({
            email: 'ana@x.com',
            name: 'Ana',
            roles: ['sales'],
            authSub: null,
            firebaseUid: 'fb-1',
        });
        expect(await repo.findByEmail('ana@x.com')).not.toBeNull();
        expect(membership.sync).toHaveBeenCalledWith('fb-1', 'sales');
        expect(audit.entries).toHaveLength(1);
        expect(audit.entries[0]).toMatchObject({
            actorId: 'owner-1',
            origin: 'user',
            entity: 'profiles',
            entityId: profile.id,
            action: 'insert',
        });
    });

    it('RF-008: e-mail já usado, mesmo arquivado, responde CONFLICT sem criar conta', async () => {
        const { repo, service, ensureAccount } = setup();
        const existing = Profile.preRegister({
            id: 'p1',
            email: 'ana@x.com',
            name: 'Ana',
            roles: [],
            firebaseUid: 'fb-0',
            now,
        });
        existing.archive(now);
        await repo.save(existing);
        await expect(
            service.execute('owner-1', { name: 'Ana', email: 'ANA@x.com', roles: [] }),
        ).rejects.toMatchObject({
            code: 'CONFLICT',
            message: 'Já existe um perfil com este e-mail. Fale com o responsável pelo acesso.',
        });
        expect(ensureAccount).not.toHaveBeenCalled();
    });

    it('RN-006: nome com 1 caractere responde PROFILE_NAME_INVALID', async () => {
        const { service, ensureAccount } = setup();
        await expect(
            service.execute('owner-1', { name: 'A', email: 'a@x.com', roles: [] }),
        ).rejects.toMatchObject({ code: 'PROFILE_NAME_INVALID' });
        expect(ensureAccount).not.toHaveBeenCalled();
    });

    it('RF-008: falha na conta do Firebase responde SERVICE_UNAVAILABLE e não grava nada', async () => {
        const { repo, service, audit, membership } = setup(
            vi.fn().mockRejectedValue(new Error('sem rede')),
        );
        await expect(
            service.execute('owner-1', { name: 'Ana', email: 'ana@x.com', roles: [] }),
        ).rejects.toMatchObject({
            code: 'SERVICE_UNAVAILABLE',
            message: 'Não foi possível concluir esta operação.',
        });
        expect(repo.rows.size).toBe(0);
        expect(audit.entries).toEqual([]);
        expect(membership.sync).not.toHaveBeenCalled();
    });

    it('RF-008: o log da falha do Firebase traz o código e nunca a mensagem', async () => {
        const logged = vi.spyOn(Logger.prototype, 'error');
        const failure = Object.assign(new Error('ana@x.com sem permissão'), {
            code: 'auth/insufficient-permission',
        });
        const { service } = setup(vi.fn().mockRejectedValue(failure));
        await expect(
            service.execute('owner-1', { name: 'Ana', email: 'ana@x.com', roles: [] }),
        ).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
        const message = String(logged.mock.calls[0]?.[0]);
        expect(message).toContain('Error');
        expect(message).toContain('auth/insufficient-permission');
        expect(message).not.toContain('ana@x.com');
    });
});
