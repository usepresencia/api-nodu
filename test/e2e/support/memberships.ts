/**
 * Empresa e vínculos com a NODU que o login central põe no token, nos testes e2e.
 *
 * @module memberships
 * @author presencia.com.br
 */
import { OTHER_WS, WS } from '../../support/workspaces.js';

/** Empresa (workspace) de teste, a mesma dos testes unitários. */
export const TEST_WORKSPACE_ID = WS;

/** Outra empresa, para provar o isolamento. */
export const OTHER_WORKSPACE_ID = OTHER_WS;

/** Nome da empresa de teste. */
export const TEST_WORKSPACE_NAME = 'Agência Teste';

/** Claims `tenant` e `tenantName` da empresa de teste (ou de outra, quando informada). */
export function noduTenant(id = TEST_WORKSPACE_ID, name = TEST_WORKSPACE_NAME) {
    return { tenant: id, tenantName: name };
}

/** Claim `noduMemberships` com o papel na empresa de teste (proprietário para owner@...). */
export function noduMemberships(email: string | undefined, role?: string) {
    const chosen = role ?? (email?.startsWith('owner@') ? 'owner' : 'sales');
    return [{ companyId: TEST_WORKSPACE_ID, role: chosen, name: TEST_WORKSPACE_NAME }];
}
