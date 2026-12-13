/**
 * Política de acesso: nível por painel, financeiro e clientes liberados.
 *
 * @module access.policy
 * @author presencia.com.br
 */
import type { AccessLevel, Panel } from '@/domain/access/panel.js';
import type { Role } from '@/domain/access/role.js';
import type { Screen } from '@/domain/access/screen.js';

const PANEL_ACCESS: Record<Panel, Partial<Record<Role, AccessLevel>>> = {
    sales: { admin: 'full', sales: 'full', strategy: 'read' },
    operations: { admin: 'full', strategy: 'full', performance: 'read' },
    traffic: { admin: 'full', performance: 'full', strategy: 'read' },
};

const FINANCIAL_ROLES: readonly Role[] = ['admin', 'strategy', 'sales'];

/** Nível da pessoa no painel: o melhor entre os papéis, ou nulo se o painel está oculto. */
export function panelLevel(
    roles: readonly Role[],
    panel: Panel,
    hiddenScreens: readonly Screen[],
): AccessLevel | null {
    if (hiddenScreens.includes(panel)) return null;
    const levels = roles.map(role => PANEL_ACCESS[panel][role]);
    if (levels.includes('full')) return 'full';
    return levels.includes('read') ? 'read' : null;
}

/** Indica se o nível obtido atende ao nível exigido (completo atende leitura). */
export function meetsLevel(actual: AccessLevel | null, required: AccessLevel): boolean {
    if (actual === null) return false;
    return actual === 'full' || required === 'read';
}

/** Indica se a pessoa vê contrato, cobrança e valores. */
export function canSeeFinancial(roles: readonly Role[], hiddenScreens: readonly Screen[]): boolean {
    if (hiddenScreens.includes('financial')) return false;
    return roles.some(role => FINANCIAL_ROLES.includes(role));
}

/** Clientes liberados: nulo vale todos (admin, sem restrição ou lista vazia). */
export function normalizeAllowedClients(
    roles: readonly Role[],
    ids: readonly string[] | null,
): string[] | null {
    if (roles.includes('admin') || ids === null || ids.length === 0) return null;
    return [...new Set(ids)];
}
