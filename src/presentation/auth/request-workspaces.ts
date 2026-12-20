/**
 * Mapeamento das empresas autenticadas para a requisição.
 * @module request-workspaces
 * @author presencia.com.br
 */
import type { VerifiedPerson } from '@/domain/auth/access-token.gateway.js';
/** Empresa atual validada no token. */
export function currentWorkspace(person: VerifiedPerson) {
    const tenant = person.tenant!;
    const membership = person.memberships.find(m => m.companyId === tenant.id);
    return { id: tenant.id, name: tenant.name || membership?.name || '' };
}
/** Empresas disponíveis nos vínculos. */
export function workspacesOf(person: VerifiedPerson) {
    return person.memberships.map(m => ({ id: m.companyId, name: m.name }));
}
