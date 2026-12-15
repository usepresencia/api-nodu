/**
 * Vínculo com a NODU que o login central põe no token, nos testes e2e.
 *
 * @module memberships
 * @author presencia.com.br
 */

/** Claim `noduMemberships` com o papel na agência de teste (proprietário para owner@...). */
export function noduMemberships(email: string | undefined, role?: string) {
    const chosen = role ?? (email?.startsWith('owner@') ? 'owner' : 'sales');
    return [{ companyId: 'agencia-teste', role: chosen }];
}
