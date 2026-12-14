/**
 * Criação do Firestore e do Auth do Admin SDK a partir da configuração.
 *
 * @module firestore.factory
 * @author presencia.com.br
 */
import type { Env } from '@/config/env.schema.js';
import { type App, cert, getApps, initializeApp } from 'firebase-admin/app';
import { type Auth, getAuth } from 'firebase-admin/auth';
import { type Firestore, getFirestore } from 'firebase-admin/firestore';

const APP_NAME = 'api-nodu';

type FirebaseConfig = Pick<
    Env,
    'FIREBASE_PROJECT_ID' | 'FIREBASE_CLIENT_EMAIL' | 'FIREBASE_PRIVATE_KEY'
>;

function firebaseApp(config: FirebaseConfig): App {
    const existing = getApps().find(app => app.name === APP_NAME);
    if (existing) return existing;
    const { FIREBASE_PROJECT_ID: projectId, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = config;
    const credential =
        FIREBASE_CLIENT_EMAIL && FIREBASE_PRIVATE_KEY
            ? cert({
                  projectId,
                  clientEmail: FIREBASE_CLIENT_EMAIL,
                  privateKey: FIREBASE_PRIVATE_KEY,
              })
            : undefined;
    return initializeApp({ projectId, ...(credential ? { credential } : {}) }, APP_NAME);
}

/**
 * Firestore do projeto configurado: com a conta de serviço quando informada, senão com a
 * credencial padrão da aplicação (ou o emulador, quando `FIRESTORE_EMULATOR_HOST` existe).
 */
export function createFirestore(config: FirebaseConfig): Firestore {
    return getFirestore(firebaseApp(config));
}

/** Firebase Auth do projeto configurado (ou o emulador, quando `FIREBASE_AUTH_EMULATOR_HOST` existe). */
export function createAuth(config: FirebaseConfig): Auth {
    return getAuth(firebaseApp(config));
}
