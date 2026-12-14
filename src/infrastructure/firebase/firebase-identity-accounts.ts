/**
 * Contas do login central no Firebase Auth do Admin SDK.
 *
 * @module firebase-identity-accounts
 * @author presencia.com.br
 */
import type { IIdentityAccounts } from '@/domain/auth/identity-accounts.gateway.js';
import { FIREBASE_AUTH } from '@/infrastructure/firebase/firebase.tokens.js';
import { Inject, Injectable } from '@nestjs/common';
import type { Auth } from 'firebase-admin/auth';

const USER_NOT_FOUND = 'auth/user-not-found';
const EMAIL_EXISTS = 'auth/email-already-exists';

const codeOf = (error: unknown) => (error as { code?: string }).code;

/** Garante a conta no Firebase Auth: reaproveita a existente ou cria sem senha, com e-mail verificado. */
@Injectable()
export class FirebaseIdentityAccounts implements IIdentityAccounts {
    constructor(@Inject(FIREBASE_AUTH) private readonly auth: Auth) {}

    async ensureAccount(email: string, name: string): Promise<{ uid: string }> {
        try {
            const { uid } = await this.auth.getUserByEmail(email);
            return { uid };
        } catch (error) {
            if (codeOf(error) !== USER_NOT_FOUND) throw error;
        }
        try {
            const { uid } = await this.auth.createUser({
                email,
                displayName: name,
                emailVerified: true,
            });
            return { uid };
        } catch (error) {
            if (codeOf(error) !== EMAIL_EXISTS) throw error;
            // Outra requisição criou a conta entre a consulta e a criação.
            const { uid } = await this.auth.getUserByEmail(email);
            return { uid };
        }
    }
}
