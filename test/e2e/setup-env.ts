/**
 * Prepara o ambiente dos testes e2e.
 *
 * @module setup-env
 * @author presencia.com.br
 */
import { configureZodLocale } from '@/config/zod-locale.js';
import { testIssuer } from './support/test-issuer.js';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://nodu:nodu@localhost:5432/nodu?schema=public';
process.env.AUTH_ISSUER = testIssuer.url;
process.env.NODU_WORKSPACE_ID = 'agencia-teste';
process.env.NODU_WORKSPACE_NAME = 'Agência Teste';
process.env.CORS_ALLOWED_ORIGINS = 'http://localhost:3000';
process.env.ACCESS_WEBHOOK_SECRET = 'segredo-do-webhook-de-acesso-para-testes-e2e';
process.env.ACCESS_WEBHOOK_SECRET_PREVIOUS = 'segredo-anterior-do-webhook-para-testes-e2e';

configureZodLocale();
