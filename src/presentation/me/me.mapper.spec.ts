/**
 * Testes da resposta do próprio perfil.
 *
 * @module me.mapper.spec
 * @author presencia.com.br
 */
import { Profile } from '@/domain/profiles/profile.entity.js';
import { toMeResponse } from '@/presentation/me/me.mapper.js';

const now = new Date('2026-12-14T12:00:00.000Z');
const base = Profile.create({
    id: 'p1',
    authSub: 's',
    firebaseUid: null,
    email: 'ana@x.com',
    name: 'Ana',
    roles: [],
    now,
});
const workspace = { id: 'presencia', name: 'Presencia' };
const with_ = (roles: Profile['roles'], hiddenScreens: Profile['hiddenScreens'] = []) =>
    Profile.rehydrate({ ...base.toProps(), roles: [...roles], hiddenScreens: [...hiddenScreens] });

describe('toMeResponse', () => {
    it('RF-011: proprietário vê os três painéis completos e o financeiro', () => {
        expect(toMeResponse(with_(['owner']), workspace)).toEqual({
            id: 'p1',
            email: 'ana@x.com',
            name: 'Ana',
            roles: ['owner'],
            panels: { sales: 'full', operations: 'full', traffic: 'full' },
            financial: true,
            hiddenScreens: [],
            workspace: { id: 'presencia', name: 'Presencia' },
        });
    });

    it('perfil sem papéis tem todos os painéis nulos e sem financeiro', () => {
        expect(toMeResponse(with_([]), workspace)).toMatchObject({
            panels: { sales: null, operations: null, traffic: null },
            financial: false,
        });
    });

    it('RN-004: telas ocultas aparecem e zeram o painel', () => {
        expect(toMeResponse(with_(['strategy'], ['traffic']), workspace)).toMatchObject({
            panels: { sales: 'read', operations: 'full', traffic: null },
            hiddenScreens: ['traffic'],
        });
    });
});
