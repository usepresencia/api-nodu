/**
 * Montagem de perfis carregados para fixtures.
 * @module profile-builder
 * @author presencia.com.br
 */
import { Profile, type ProfileProps } from '@/domain/profiles/profile.entity.js';
/** Monta um perfil carregado para testes. */
export function aProfile(overrides: Partial<ProfileProps> & { now?: Date } = {}): Profile {
    const { now = new Date('2026-12-01T12:00:00Z'), ...props } = overrides;
    return Profile.rehydrate({
        id: 'profile-1',
        workspaceId: '11111111-1111-4111-8111-111111111111',
        authSub: 'sub-1',
        email: 'pessoa@example.com',
        name: 'Pessoa',
        roles: ['owner'],
        active: true,
        archivedAt: null,
        hiddenScreens: [],
        allowedClientIds: null,
        createdAt: now,
        updatedAt: now,
        ...props,
    });
}
