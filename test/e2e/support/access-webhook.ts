/**
 * Assinatura dos eventos de acesso enviados nos testes e2e, como o login central faz.
 *
 * @module access-webhook
 * @author presencia.com.br
 */
import { createHmac, randomUUID } from 'node:crypto';
import { TEST_WORKSPACE_ID } from './memberships.js';

/** Corpo de um evento de acesso da agência de teste, com o vínculo ativo como Comercial. */
export function accessEvent(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        id: randomUUID(),
        type: 'access.granted',
        occurredAt: new Date().toISOString(),
        productId: 'nodu',
        workspaceId: TEST_WORKSPACE_ID,
        identityId: 'identity-nova',
        firebaseUid: 'fb-nova',
        email: 'nova@presencia.com.br',
        name: 'Nova Pessoa',
        role: 'sales',
        status: 'active',
        ...overrides,
    };
}

/** Cabeçalho `X-Presencia-Signature` do corpo, com o segredo do ambiente de teste. */
export function signAccessEvent(
    body: string,
    t = Math.floor(Date.now() / 1000),
    secret = process.env.ACCESS_WEBHOOK_SECRET!,
): string {
    return `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;
}
