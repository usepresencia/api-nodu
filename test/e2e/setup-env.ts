/**
 * Prepara o ambiente dos testes e2e e exige os Firebase Emulators.
 *
 * @module setup-env
 * @author presencia.com.br
 */
import { configureZodLocale } from '@/config/zod-locale.js';
import { testIssuer } from './support/test-issuer.js';

if (!process.env.FIREBASE_AUTH_EMULATOR_HOST || !process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('Rode os testes e2e com `npm run test:e2e` (sobe os Firebase Emulators).');
}

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://nodu:nodu@localhost:5432/nodu?schema=public';
process.env.AUTH_ISSUER = testIssuer.url;
process.env.FIREBASE_PROJECT_ID = process.env.GCLOUD_PROJECT ?? 'demo-nodu';
process.env.NODU_WORKSPACE_ID = 'agencia-teste';
process.env.NODU_WORKSPACE_NAME = 'Agência Teste';
process.env.INITIAL_OWNER_EMAILS = 'owner@presencia.com.br';
process.env.CORS_ALLOWED_ORIGINS = 'http://localhost:3000';
process.env.ACCESS_WEBHOOK_SECRET = 'segredo-do-webhook-de-acesso-para-testes-e2e';

configureZodLocale();
