/**
 * Testes da entidade de perfil.
 *
 * @module profile.entity.spec
 * @author presencia.com.br
 */
import type { Role } from '@/domain/access/role.js';
import { Profile, type ProfileProps } from '@/domain/profiles/profile.entity.js';
import { WS } from '@test/support/workspaces.js';
import { aProfile } from '../../../test/support/profile-builder.js';

const now = new Date('2026-12-14T12:00:00.000Z');

const props = (overrides: Partial<ProfileProps> = {}): ProfileProps => ({
    id: 'id-1',
    workspaceId: WS,
    authSub: 'sub-1',
    email: 'ana@presencia.com.br',
    name: 'Ana',
    roles: ['strategy'],
    active: true,
    archivedAt: null,
    hiddenScreens: [],
    allowedClientIds: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
});

describe('Profile', () => {
    it.each([true, false])('editar papéis e telas preserva situação ativa %s', active => {
        const profile = aProfile({ active, roles: ['sales'], hiddenScreens: [] });
        const later = new Date(now.getTime() + 1000);
        profile.changeAccess({ roles: ['strategy'], hiddenScreens: ['traffic'] }, later);
        expect(profile.active).toBe(active);
        expect(profile.roles).toEqual(['strategy']);
        expect(profile.hiddenScreens).toEqual(['traffic']);
        expect(profile.updatedAt).toEqual(later);
    });

    it('concede papel principal sem alterar telas ou arquivamento e detecta repetição', () => {
        const profile = aProfile({
            roles: ['owner', 'sales', 'performance'],
            active: false,
            hiddenScreens: ['traffic'],
            archivedAt: now,
        });
        expect(profile.grantPrimaryRole('strategy', now)).toBe(true);
        expect(profile.roles).toEqual(['strategy', 'sales', 'performance']);
        expect(profile.active).toBe(true);
        expect(profile.hiddenScreens).toEqual(['traffic']);
        expect(profile.archivedAt).toEqual(now);
        expect(profile.grantPrimaryRole('strategy', now)).toBe(false);
        expect(profile.deactivate(now)).toBe(true);
        expect(profile.deactivate(now)).toBe(false);
    });

    it('RN-008: perfil novo nasce ativo, sem telas ocultas e vendo todos os clientes', () => {
        const profile = Profile.create({
            id: 'id',
            workspaceId: WS,
            authSub: 'sub',
            email: 'a@b.c',
            name: 'Ana',
            roles: [],
            now,
        });
        expect(profile.toProps()).toEqual({
            id: 'id',
            workspaceId: WS,
            authSub: 'sub',
            email: 'a@b.c',
            name: 'Ana',
            roles: [],
            active: true,
            archivedAt: null,
            hiddenScreens: [],
            allowedClientIds: null,
            createdAt: now,
            updatedAt: now,
        });
    });

    it('restaura as propriedades sem alterá-las', () => {
        expect(Profile.rehydrate(props()).toProps()).toEqual(props());
    });

    it('RF-022: guarda o estado lido do banco, e o perfil novo não tem nenhum', () => {
        const loaded = Profile.rehydrate(props());
        loaded.rename('Ana Paula', new Date('2026-12-15T12:00:00.000Z'));
        expect(loaded.persistedProps()).toEqual(props());
        const created = Profile.create({
            id: 'id',
            workspaceId: WS,
            authSub: 'sub',
            email: 'a@b.c',
            name: 'Ana',
            roles: [],
            now,
        });
        expect(created.persistedProps()).toBeNull();
    });

    it('RN-006: renomeia com nome válido e atualiza a data', () => {
        const profile = Profile.rehydrate(props());
        const later = new Date('2026-12-15T12:00:00.000Z');
        profile.rename('  Ana Paula ', later);
        expect(profile.name).toBe('Ana Paula');
        expect(profile.updatedAt).toEqual(later);
    });

    it('RN-006: nome inválido não altera o perfil', () => {
        const profile = Profile.rehydrate(props());
        expect(() => profile.rename('A', now)).toThrow('O nome precisa ter de 2 a 80 caracteres.');
        expect(profile.name).toBe('Ana');
    });

    it('troca a conta vinculada', () => {
        const profile = Profile.rehydrate(props());
        profile.relink('sub-2', now);
        expect(profile.authSub).toBe('sub-2');
    });

    it('RF-006: fica bloqueado quando inativo ou arquivado', () => {
        expect(Profile.rehydrate(props()).isBlocked()).toBe(false);
        expect(Profile.rehydrate(props({ active: false })).isBlocked()).toBe(true);
        expect(Profile.rehydrate(props({ archivedAt: now })).isBlocked()).toBe(true);
    });

    it('RF-008: pré-cadastro nasce ativo, com os papéis e sem sub do login', () => {
        const p = aProfile({
            authSub: null,
            id: 'p1',
            workspaceId: WS,
            email: 'ana@x.com',
            name: 'Ana',
            roles: ['sales'],
            now,
        });
        expect(p.toProps()).toMatchObject({
            authSub: null,
            roles: ['sales'],
            active: true,
            archivedAt: null,
        });
    });

    it('RF-009: troca papéis e telas ocultas', () => {
        const later = new Date('2026-12-15T12:00:00.000Z');
        const p = Profile.rehydrate(props());
        p.changeAccess({ roles: ['owner', 'sales'], hiddenScreens: ['traffic'] }, later);
        expect(p.toProps()).toMatchObject({
            roles: ['owner', 'sales'],
            active: true,
            hiddenScreens: ['traffic'],
            updatedAt: later,
        });
    });

    it('RF-061: arquivar preenche archivedAt e restaurar limpa', () => {
        const later = new Date('2026-12-15T12:00:00.000Z');
        const p = Profile.rehydrate(props());
        p.archive(later);
        expect(p.archivedAt).toEqual(later);
        expect(p.isBlocked()).toBe(true);
        p.restore(later);
        expect(p.archivedAt).toBeNull();
    });

    describe('Profile: estado gravado', () => {
        it('archive e restore informam se mudaram algo e não regravam a data', () => {
            const first = new Date('2026-12-15T12:00:00.000Z');
            const second = new Date('2026-12-16T12:00:00.000Z');
            const p = Profile.rehydrate(props());
            expect(p.restore(first)).toBe(false);
            expect(p.updatedAt).toEqual(now);
            expect(p.archive(first)).toBe(true);
            expect(p.archive(second)).toBe(false);
            expect(p.archivedAt).toEqual(first);
            expect(p.updatedAt).toEqual(first);
            expect(p.restore(second)).toBe(true);
            expect(p.archivedAt).toBeNull();
        });

        it('markPersisted renova o estado gravado e a data de leitura', () => {
            const later = new Date('2026-12-15T12:00:00.000Z');
            const p = Profile.rehydrate(props());
            p.rename('Ana Paula', later);
            p.markPersisted();
            expect(p.persistedUpdatedAt).toEqual(later);
            expect(p.persistedProps()).toMatchObject({ name: 'Ana Paula', updatedAt: later });
        });

        it('o estado gravado não compartilha vetores com o perfil', () => {
            const p = Profile.rehydrate(props({ roles: ['sales'], hiddenScreens: ['traffic'] }));
            const roles = p.roles as Role[];
            roles.push('owner');
            expect(p.persistedProps()?.roles).toEqual(['sales']);
            expect(p.persistedProps()?.hiddenScreens).toEqual(['traffic']);
        });
    });
});
