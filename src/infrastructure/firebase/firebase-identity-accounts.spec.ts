/**
 * Testes das contas do login central com um Auth falso (caminhos de erro).
 *
 * @module firebase-identity-accounts.spec
 * @author presencia.com.br
 */
import { FirebaseIdentityAccounts } from '@/infrastructure/firebase/firebase-identity-accounts.js';
import type { Auth } from 'firebase-admin/auth';

const failure = (code: string) => Object.assign(new Error(code), { code });

function accountsWith(
    auth: Partial<Record<'getUserByEmail' | 'createUser', ReturnType<typeof vi.fn>>>,
) {
    return new FirebaseIdentityAccounts(auth as unknown as Auth);
}

describe('FirebaseIdentityAccounts', () => {
    it('conta criada por outra requisição entre a consulta e a criação é reaproveitada', async () => {
        const getUserByEmail = vi
            .fn()
            .mockRejectedValueOnce(failure('auth/user-not-found'))
            .mockResolvedValueOnce({ uid: 'fb-outra' });
        const createUser = vi.fn().mockRejectedValue(failure('auth/email-already-exists'));
        await expect(
            accountsWith({ getUserByEmail, createUser }).ensureAccount('a@x.com', 'Ana'),
        ).resolves.toEqual({ uid: 'fb-outra' });
        expect(getUserByEmail).toHaveBeenCalledTimes(2);
    });

    it('outro erro do Firebase sobe sem tentar criar', async () => {
        const getUserByEmail = vi.fn().mockRejectedValue(failure('auth/insufficient-permission'));
        const createUser = vi.fn();
        await expect(
            accountsWith({ getUserByEmail, createUser }).ensureAccount('a@x.com', 'Ana'),
        ).rejects.toMatchObject({ code: 'auth/insufficient-permission' });
        expect(createUser).not.toHaveBeenCalled();
    });
});
