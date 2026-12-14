/**
 * Módulo global do Firebase Admin: Firestore único e membros do produto NODU.
 *
 * @module firebase.module
 * @author presencia.com.br
 */
import type { Env } from '@/config/env.schema.js';
import { PRODUCT_MEMBERSHIP } from '@/domain/workspaces/product-membership.gateway.js';
import { FIRESTORE } from '@/infrastructure/firebase/firebase.tokens.js';
import { FirestoreProductMembership } from '@/infrastructure/firebase/firestore-product-membership.js';
import { createFirestore } from '@/infrastructure/firebase/firestore.factory.js';
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Disponibiliza o `IProductMembership` gravado no Firestore. */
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
        { provide: PRODUCT_MEMBERSHIP, useClass: FirestoreProductMembership },
    ],
    exports: [PRODUCT_MEMBERSHIP],
})
export class FirebaseModule {}
