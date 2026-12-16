/**
 * Prepara o ambiente dos testes e2e.
 *
 * @module setup-env
 * @author presencia.com.br
 */
import { configureZodLocale } from '@/config/zod-locale.js';
import { e2eDatabaseUrl } from './support/e2e-database.js';
import { testIssuer } from './support/test-issuer.js';

process.env.NODE_ENV = 'test';
// O banco é criado e apagado a cada rodada (global-setup); o DATABASE_URL do shell não vale aqui.
process.env.DATABASE_URL = e2eDatabaseUrl().toString();
process.env.AUTH_ISSUER = testIssuer.url;
process.env.NODU_WORKSPACE_ID = 'agencia-teste';
process.env.NODU_WORKSPACE_NAME = 'Agência Teste';
process.env.CORS_ALLOWED_ORIGINS = 'http://localhost:3000';
process.env.ACCESS_WEBHOOK_SECRET = 'segredo-do-webhook-de-acesso-para-testes-e2e';
process.env.ACCESS_WEBHOOK_SECRET_PREVIOUS = 'segredo-anterior-do-webhook-para-testes-e2e';

configureZodLocale();
