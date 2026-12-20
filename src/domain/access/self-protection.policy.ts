/**
 * Proteção contra o proprietário tirar o próprio acesso (RN-007).
 *
 * @module self-protection.policy
 * @author presencia.com.br
 */
import { selfLockout } from '@/domain/access/access.errors.js';
import type { Role } from '@/domain/access/role.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';

/**
 * Recusa a mudança que deixaria o próprio ator sem proprietário, inativo ou arquivado.
 *
 * @throws DomainError `CONFLICT` quando o ator é o alvo e o próximo estado o tranca para fora
 */
export function assertNotSelfLockout(
    actorId: string,
    target: Profile,
    next: { roles: readonly Role[]; active: boolean; archived: boolean },
): void {
    if (actorId !== target.id) return;
    if (next.roles.includes('owner') && next.active && !next.archived) return;
    throw selfLockout();
}
