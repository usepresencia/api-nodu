/**
 * Empresa e vínculos com a NODU que o login central põe no token, nos testes e2e.
 *
 * @module memberships
 * @author presencia.com.br
 */

/** Empresa (workspace) de teste, UUID v4. */
export const TEST_WORKSPACE_ID = '5b0c1f4e-6a53-4f0b-9d0e-3c2a7e8d1a01';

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
