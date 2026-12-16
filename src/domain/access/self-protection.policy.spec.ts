/**
 * Testes da proteção contra o proprietário tirar o próprio acesso.
 *
 * @module self-protection.policy.spec
 * @author presencia.com.br
 */
import { assertNotSelfLockout } from '@/domain/access/self-protection.policy.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import { WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-14T12:00:00.000Z');
const target = Profile.preRegister({
    id: 'a1',
    workspaceId: WS,
    email: 'a@x.com',
    name: 'Ana',
    roles: ['owner'],
    firebaseUid: 'fb-1',
    now,
});
const ok = { roles: ['owner' as const], active: true, archived: false };

describe('assertNotSelfLockout', () => {
    it('RN-007: o proprietário pode editar a si mesmo mantendo o papel owner, ativo e desarquivado', () => {
        expect(() => assertNotSelfLockout('a1', target, ok)).not.toThrow();
    });

    it.each([
        ['sem proprietário', { ...ok, roles: ['sales' as const] }],
        ['inativo', { ...ok, active: false }],
        ['arquivado', { ...ok, archived: true }],
    ])('RN-007: recusa o próprio ator %s', (_name, next) => {
        expect(() => assertNotSelfLockout('a1', target, next)).toThrow(
            'Você não pode tirar o seu próprio acesso de proprietário.',
        );
    });

    it('RN-007: um proprietário pode fazer qualquer coisa com outro proprietário', () => {
        expect(() =>
            assertNotSelfLockout('outro', target, { roles: [], active: false, archived: true }),
        ).not.toThrow();
    });
});
