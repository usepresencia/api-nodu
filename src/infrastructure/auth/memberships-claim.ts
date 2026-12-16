/**
 * Leitura dos vínculos com a NODU que o login central põe no token.
 *
 * @module memberships-claim
 * @author presencia.com.br
 */
import { z } from 'zod';

const CLAIM = 'noduMemberships';

const membershipSchema = z.object({
    companyId: z.string().min(1),
    role: z.string().min(1),
    name: z.string().min(1),
});

/** Vínculos `{ companyId, role, name }` da claim `noduMemberships`; itens mal formados ficam de fora. */
export function membershipsFrom(
    claims: Readonly<Record<string, unknown>>,
): { companyId: string; role: string; name: string }[] {
    const value = claims[CLAIM];
    if (!Array.isArray(value)) return [];
    return value.flatMap((item: unknown) => {
        const parsed = membershipSchema.safeParse(item);
        return parsed.success ? [parsed.data] : [];
    });
}
