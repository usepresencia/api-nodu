/**
 * Conversão entre o perfil do domínio e a linha `profiles` do Prisma.
 *
 * @module profile.prisma.mapper
 * @author presencia.com.br
 */
import { Profile } from '@/domain/profiles/profile.entity.js';
import type { Prisma, Profile as ProfileRow } from '@prisma/client';

/** Converte a linha do banco no perfil do domínio. */
export function toDomain(row: ProfileRow): Profile {
    const { restrictClients, allowedClientIds, ...rest } = row;
    return Profile.rehydrate({
        ...rest,
        allowedClientIds: restrictClients ? allowedClientIds : null,
    });
}

/** Converte o perfil do domínio nos dados de gravação do Prisma. */
export function toPersistence(profile: Profile): Prisma.ProfileUncheckedCreateInput {
    const props = profile.toProps();
    return {
        id: props.id,
        workspaceId: props.workspaceId,
        authSub: props.authSub,
        firebaseUid: props.firebaseUid,
        email: props.email,
        name: props.name,
        roles: props.roles,
        active: props.active,
        archivedAt: props.archivedAt,
        hiddenScreens: props.hiddenScreens,
        restrictClients: props.allowedClientIds !== null,
        allowedClientIds: props.allowedClientIds ?? [],
    };
}
