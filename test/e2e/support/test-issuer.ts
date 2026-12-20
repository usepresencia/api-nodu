/**
 * Instância do emissor local compartilhada pelos testes e2e.
 *
 * @module test-issuer
 * @author presencia.com.br
 */
import { startTestIssuer } from '../../support/auth-issuer.js';

/** Emissor local usado como `AUTH_ISSUER` nos testes e2e. */
export const testIssuer = await startTestIssuer();
