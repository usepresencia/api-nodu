/**
 * Módulo global do Firebase Admin: Firestore e Auth únicos, contas e membros do produto NODU.
 *
 * @module firebase.module
 * @author presencia.com.br
 */
import type { Env } from '@/config/env.schema.js';
import { IDENTITY_ACCOUNTS } from '@/domain/auth/identity-accounts.gateway.js';
import { PRODUCT_MEMBERSHIP } from '@/domain/workspaces/product-membership.gateway.js';
import { FirebaseIdentityAccounts } from '@/infrastructure/firebase/firebase-identity-accounts.js';
import { FIREBASE_AUTH, FIRESTORE } from '@/infrastructure/firebase/firebase.tokens.js';
import { FirestoreProductMembership } from '@/infrastructure/firebase/firestore-product-membership.js';
import { createAuth, createFirestore } from '@/infrastructure/firebase/firestore.factory.js';
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Disponibiliza o `IProductMembership` (Firestore) e o `IIdentityAccounts` (Auth) do Firebase. */
@Global()
@Module({
    providers: [
        {
            provide: FIRESTORE,
            useFactory: (config: ConfigService<Env, true>) =>
                createFirestore({
                    FIREBASE_PROJECT_ID: config.get('FIREBASE_PROJECT_ID', { infer: true }),
                    FIREBASE_CLIENT_EMAIL: config.get<string | undefined>('FIREBASE_CLIENT_EMAIL'),
                    FIREBASE_PRIVATE_KEY: config.get<string | undefined>('FIREBASE_PRIVATE_KEY'),
                }),
            inject: [ConfigService],
        },
        {
            provide: FIREBASE_AUTH,
            useFactory: (config: ConfigService<Env, true>) =>
                createAuth({
                    FIREBASE_PROJECT_ID: config.get('FIREBASE_PROJECT_ID', { infer: true }),
                    FIREBASE_CLIENT_EMAIL: config.get<string | undefined>('FIREBASE_CLIENT_EMAIL'),
                    FIREBASE_PRIVATE_KEY: config.get<string | undefined>('FIREBASE_PRIVATE_KEY'),
                }),
            inject: [ConfigService],
        },
        { provide: IDENTITY_ACCOUNTS, useClass: FirebaseIdentityAccounts },
        { provide: PRODUCT_MEMBERSHIP, useClass: FirestoreProductMembership },
    ],
    exports: [PRODUCT_MEMBERSHIP, IDENTITY_ACCOUNTS],
})
export class FirebaseModule {}
