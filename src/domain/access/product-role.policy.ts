/**
 * Papel que a pessoa recebe no produto NODU do login central (tela de produtos).
 *
 * @module product-role.policy
 * @author presencia.com.br
 */
import type { Role } from '@/domain/access/role.js';

const PRIORITY: readonly Role[] = ['owner', 'strategy', 'sales', 'performance'];

/** Mantém o papel principal primeiro e os cargos extras de prioridade menor. */
export function withPrimaryRole(roles: readonly Role[], role: Role): Role[] {
    const rank = PRIORITY.indexOf(role);
    return [role, ...roles.filter(extra => PRIORITY.indexOf(extra) > rank)];
}
