/**
 * Papel que a pessoa recebe no produto NODU do login central (tela de produtos).
 *
 * @module product-role.policy
 * @author presencia.com.br
 */
import type { Role } from '@/domain/access/role.js';

const PRIORITY: readonly Role[] = ['owner', 'strategy', 'sales', 'performance'];

/** Papel principal da pessoa no produto, ou nulo se ela não deve aparecer como membro. */
export function productRole(roles: readonly Role[], blocked: boolean): Role | null {
    if (blocked) return null;
    return PRIORITY.find(role => roles.includes(role)) ?? null;
}

/**
 * Papéis da pessoa com `role` como principal: ele vem primeiro e só ficam os cargos extras de
 * prioridade menor. Um papel acima dele sairia do alcance do login central (um rebaixamento lá
 * não valeria aqui), por isso sai.
 */
export function withPrimaryRole(roles: readonly Role[], role: Role): Role[] {
    const rank = PRIORITY.indexOf(role);
    return [role, ...roles.filter(extra => PRIORITY.indexOf(extra) > rank)];
}
