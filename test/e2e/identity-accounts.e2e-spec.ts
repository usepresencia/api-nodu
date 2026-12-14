/**
 * Teste e2e das contas do login central contra o emulador de Auth.
 *
 * @module identity-accounts.e2e-spec
 * @author presencia.com.br
 */
import { FirebaseIdentityAccounts } from '@/infrastructure/firebase/firebase-identity-accounts.js';
import { createAuth } from '@/infrastructure/firebase/firestore.factory.js';
import { clearEmulators } from '@test/e2e/support/firebase-emulator.js';

describe('FirebaseIdentityAccounts (emulador de Auth)', () => {
    const auth = createAuth({
        FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID as string,
        FIREBASE_CLIENT_EMAIL: undefined,
        FIREBASE_PRIVATE_KEY: undefined,
    });
    const accounts = new FirebaseIdentityAccounts(auth);

    beforeEach(async () => {
        await clearEmulators();
    });

    it('ensureAccount cria uma conta com o e-mail verificado e sem senha', async () => {
        const { uid } = await accounts.ensureAccount('nova@x.com', 'Nova Pessoa');
        const user = await auth.getUser(uid);
        expect(user).toMatchObject({
            email: 'nova@x.com',
            displayName: 'Nova Pessoa',
            emailVerified: true,
        });
        expect(user.passwordHash).toBeUndefined();
    });

    it('ensureAccount devolve a conta existente sem alterá-la', async () => {
        const existing = await auth.createUser({
            email: 'velha@x.com',
            displayName: 'Velha',
            emailVerified: false,
        });
        const { uid } = await accounts.ensureAccount('velha@x.com', 'Outro Nome');
        expect(uid).toBe(existing.uid);
        expect((await auth.getUser(uid)).displayName).toBe('Velha');
    });
});
