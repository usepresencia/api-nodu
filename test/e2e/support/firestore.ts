/**
 * Acesso ao Firestore do emulador nos testes e2e.
 *
 * @module firestore
 * @author presencia.com.br
 */
import { getApps, initializeApp } from 'firebase-admin/app';
import { type Firestore, getFirestore } from 'firebase-admin/firestore';

const APP_NAME = 'e2e';

/** Firestore do emulador, para conferir o que a API gravou. */
export function emulatorFirestore(): Firestore {
    const app =
        getApps().find(existing => existing.name === APP_NAME) ??
        initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID }, APP_NAME);
    return getFirestore(app);
}
