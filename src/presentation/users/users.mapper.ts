/**
 * Resposta das rotas de usuários.
 *
 * @module users.mapper
 * @author presencia.com.br
 */
import type { Role } from '@/domain/access/role.js';
import type { Screen } from '@/domain/access/screen.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';

/** Pessoa da equipe como a administração a enxerga. */
export type UserResponse = {
    id: string;
    email: string;
    name: string;
    roles: Role[];
    active: boolean;
    archivedAt: string | null;
    hiddenScreens: Screen[];
    pending: boolean;
};

/** Monta a resposta de uma pessoa; `pending` indica que ela ainda não entrou (sem `authSub`). */
export function toUserResponse(profile: Profile): UserResponse {
    return {
        id: profile.id,
        email: profile.email,
        name: profile.name,
        roles: [...profile.roles],
        active: profile.active,
        archivedAt: profile.archivedAt?.toISOString() ?? null,
        hiddenScreens: [...profile.hiddenScreens],
        pending: profile.authSub === null,
    };
}
