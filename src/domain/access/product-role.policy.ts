/**
 * Papel que a pessoa recebe no produto NODU do login central (tela de produtos).
 *
 * @module product-role.policy
 * @author presencia.com.br
 */
import type { Role } from '@/domain/access/role.js';

const PRIORITY: readonly Role[] = ['admin', 'strategy', 'sales', 'performance'];

/** Papel principal da pessoa no produto, ou nulo se ela não deve aparecer como membro. */
export function productRole(roles: readonly Role[], blocked: boolean): Role | null {
    if (blocked) return null;
    return PRIORITY.find(role => roles.includes(role)) ?? null;
}
