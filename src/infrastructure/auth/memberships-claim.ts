/**
 * Leitura dos vínculos com a NODU que o login central põe no token.
 *
 * @module memberships-claim
 * @author presencia.com.br
 */
import type { ProductMembership } from '@/domain/auth/access-token.gateway.js';
import { parseWorkspaceId } from '@/domain/workspace/workspace-id.js';
import { z } from 'zod';

const CLAIM = 'noduMemberships';

const membershipSchema = z.object({
    companyId: z.string().min(1),
    role: z.string().min(1),
    name: z.string().min(1),
});

/**
 * Vínculos `{ companyId, role, name }` da claim `noduMemberships`, com o `companyId` em minúsculas.
 * Itens mal formados ou com `companyId` fora do UUID v4 ficam de fora; de vínculos repetidos da
 * mesma empresa, vale o primeiro.
 */
export function membershipsFrom(claims: Readonly<Record<string, unknown>>): ProductMembership[] {
    const value = claims[CLAIM];
    if (!Array.isArray(value)) return [];
    const byCompany = new Map<string, ProductMembership>();
    for (const item of value) {
        const parsed = membershipSchema.safeParse(item);
        const companyId = parsed.success ? parseWorkspaceId(parsed.data.companyId) : null;
        if (parsed.success && companyId && !byCompany.has(companyId)) {
            byCompany.set(companyId, { ...parsed.data, companyId });
        }
    }
    return [...byCompany.values()];
}
