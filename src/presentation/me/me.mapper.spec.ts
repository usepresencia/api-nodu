/**
 * Testes da resposta do próprio perfil.
 *
 * @module me.mapper.spec
 * @author presencia.com.br
 */
import { Profile } from '@/domain/profiles/profile.entity.js';
import { toMeResponse } from '@/presentation/me/me.mapper.js';
import { aProfile } from '@test/support/profile-builder.js';
import { WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-14T12:00:00.000Z');
const base = aProfile({
    id: 'p1',
    workspaceId: WS,
    authSub: 's',
    email: 'ana@x.com',
    name: 'Ana',
    roles: [],
    now,
});
const workspace = { id: 'presencia', name: 'Presencia' };
const workspaces = [workspace];
const brand = { agency: 'Presencia', contact: 'Ana' };
const with_ = (roles: Profile['roles'], hiddenScreens: Profile['hiddenScreens'] = []) =>
    Profile.rehydrate({ ...base.toProps(), roles: [...roles], hiddenScreens: [...hiddenScreens] });

describe('toMeResponse', () => {
    it('RF-011: proprietário vê os três painéis completos e o financeiro', () => {
        expect(toMeResponse(with_(['owner']), workspace, workspaces, brand)).toEqual({
            id: 'p1',
            email: 'ana@x.com',
            name: 'Ana',
            roles: ['owner'],
            panels: { sales: 'full', operations: 'full', traffic: 'full' },
            financial: true,
            hiddenScreens: [],
            workspace: { id: 'presencia', name: 'Presencia' },
            workspaces: [{ id: 'presencia', name: 'Presencia' }],
            brand: { agency: 'Presencia', contact: 'Ana' },
        });
    });

    it('lista as empresas em ordem alfabética do nome, em pt-BR', () => {
        const unordered = [
            { id: 'z', name: 'Zeta' },
            { id: 'o', name: 'Ótima' },
            { id: 'a', name: 'Alfa' },
        ];
        expect(
            toMeResponse(with_([]), workspace, unordered, brand).workspaces.map(w => w.id),
        ).toEqual(['a', 'o', 'z']);
    });

    it('perfil sem papéis tem todos os painéis nulos e sem financeiro', () => {
        expect(toMeResponse(with_([]), workspace, workspaces, brand)).toMatchObject({
            panels: { sales: null, operations: null, traffic: null },
            financial: false,
        });
    });

    it('RN-004: telas ocultas aparecem e zeram o painel', () => {
        expect(
            toMeResponse(with_(['strategy'], ['traffic']), workspace, workspaces, brand),
        ).toMatchObject({
            panels: { sales: 'read', operations: 'full', traffic: null },
            hiddenScreens: ['traffic'],
        });
    });
});
