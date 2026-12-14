/**
 * Testes da proteção contra o administrador tirar o próprio acesso.
 *
 * @module self-protection.policy.spec
 * @author presencia.com.br
 */
import { assertNotSelfLockout } from '@/domain/access/self-protection.policy.js';
import { Profile } from '@/domain/profiles/profile.entity.js';

const now = new Date('2026-12-14T12:00:00.000Z');
const target = Profile.preRegister({
    id: 'a1',
    email: 'a@x.com',
    name: 'Ana',
    roles: ['admin'],
    firebaseUid: 'fb-1',
    now,
});
const ok = { roles: ['admin' as const], active: true, archived: false };

describe('assertNotSelfLockout', () => {
    it('RN-007: o admin pode editar a si mesmo mantendo admin, ativo e desarquivado', () => {
        expect(() => assertNotSelfLockout('a1', target, ok)).not.toThrow();
    });

    it.each([
        ['sem admin', { ...ok, roles: ['sales' as const] }],
        ['inativo', { ...ok, active: false }],
        ['arquivado', { ...ok, archived: true }],
    ])('RN-007: recusa o próprio ator %s', (_name, next) => {
        expect(() => assertNotSelfLockout('a1', target, next)).toThrow(
            'Você não pode tirar o seu próprio acesso de administrador.',
        );
    });

    it('RN-007: um admin pode fazer qualquer coisa com outro admin', () => {
        expect(() =>
            assertNotSelfLockout('outro', target, { roles: [], active: false, archived: true }),
        ).not.toThrow();
    });
});
