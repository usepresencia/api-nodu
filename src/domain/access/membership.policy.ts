/**
 * Resolução do papel nos vínculos da empresa.
 * @module membership.policy
 * @author presencia.com.br
 */
import type { ProductMembership } from '@/domain/auth/access-token.gateway.js';
import { isRole, type Role } from './role.js';
/** Resolve o papel na empresa solicitada. */
export function roleInWorkspace(
    memberships: readonly ProductMembership[],
    workspaceId: string,
): Role | null {
    const found = memberships.find(m => m.companyId === workspaceId && isRole(m.role));
    return found ? (found.role as Role) : null;
}
