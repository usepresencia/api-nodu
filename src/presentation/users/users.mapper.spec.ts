/**
 * Testes da resposta das rotas de usuários.
 *
 * @module users.mapper.spec
 * @author presencia.com.br
 */
import { Profile } from '@/domain/profiles/profile.entity.js';
import { toUserResponse } from '@/presentation/users/users.mapper.js';
import { aProfile } from '@test/support/profile-builder.js';
import { WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-14T12:00:00.000Z');

describe('toUserResponse', () => {
    it('pessoa pré-cadastrada, sem login, vem com identityId nulo e sem pending', () => {
        const profile = aProfile({
            authSub: null,
            id: 'p1',
            workspaceId: WS,
            email: 'ana@x.com',
            name: 'Ana',
            roles: ['sales'],
            now,
        });
        expect(toUserResponse(profile)).toEqual({
            id: 'p1',
            email: 'ana@x.com',
            name: 'Ana',
            roles: ['sales'],
            active: true,
            archivedAt: null,
            hiddenScreens: [],
            identityId: null,
        });
    });

    it('RF-061: perfil arquivado traz archivedAt em ISO e o identityId do login central', () => {
        const profile = Profile.rehydrate({
            ...aProfile({
                id: 'p2',
                workspaceId: WS,
                authSub: 's',
                email: 'b@x.com',
                name: 'Bia',
                roles: [],
                now,
            }).toProps(),
            archivedAt: now,
        });
        expect(toUserResponse(profile)).toMatchObject({
            archivedAt: '2026-12-14T12:00:00.000Z',
            identityId: 's',
        });
        expect(toUserResponse(profile)).not.toHaveProperty('pending');
    });
});
