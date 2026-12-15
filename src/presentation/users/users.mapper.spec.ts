/**
 * Testes da resposta das rotas de usuários.
 *
 * @module users.mapper.spec
 * @author presencia.com.br
 */
import { Profile } from '@/domain/profiles/profile.entity.js';
import { toUserResponse } from '@/presentation/users/users.mapper.js';

const now = new Date('2026-12-14T12:00:00.000Z');

describe('toUserResponse', () => {
    it('RF-008: pessoa pré-cadastrada, sem authSub, aparece como pendente', () => {
        const profile = Profile.preRegister({
            id: 'p1',
            email: 'ana@x.com',
            name: 'Ana',
            roles: ['sales'],
            firebaseUid: 'fb-1',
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
            pending: true,
        });
    });

    it('RF-061: perfil arquivado traz archivedAt em ISO e não é pendente com authSub', () => {
        const profile = Profile.rehydrate({
            ...Profile.create({
                id: 'p2',
                authSub: 's',
                firebaseUid: null,
                email: 'b@x.com',
                name: 'Bia',
                roles: [],
                now,
            }).toProps(),
            archivedAt: now,
        });
        expect(toUserResponse(profile)).toMatchObject({
            archivedAt: '2026-12-14T12:00:00.000Z',
            pending: false,
        });
    });
});
