/**
 * Testes da conversão entre o perfil do domínio e a linha do Prisma.
 *
 * @module profile.prisma.mapper.spec
 * @author presencia.com.br
 */
import { Profile, type ProfileProps } from '@/domain/profiles/profile.entity.js';
import { toDomain, toPersistence } from '@/infrastructure/persistence/profile.prisma.mapper.js';
import { WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-14T12:00:00.000Z');
const props = (allowedClientIds: string[] | null): ProfileProps => ({
    id: 'id-1',
    workspaceId: WS,
    authSub: 'sub-1',
    firebaseUid: null,
    email: 'ana@presencia.com.br',
    name: 'Ana',
    roles: ['strategy'],
    active: true,
    archivedAt: null,
    hiddenScreens: ['financial'],
    allowedClientIds,
    createdAt: now,
    updatedAt: now,
});

describe('profile.prisma.mapper', () => {
    it('RN-005: sem restrição de clientes grava lista vazia e restrict_clients falso', () => {
        const row = toPersistence(Profile.rehydrate(props(null)));
        expect(row).toMatchObject({ restrictClients: false, allowedClientIds: [] });
    });

    it('RN-005: lista de clientes grava restrict_clients verdadeiro', () => {
        const row = toPersistence(Profile.rehydrate(props(['c1', 'c2'])));
        expect(row).toMatchObject({ restrictClients: true, allowedClientIds: ['c1', 'c2'] });
    });

    it.each([[null], [['c1']]])('ida e volta preserva o perfil (%j)', allowed => {
        const row = {
            ...toPersistence(Profile.rehydrate(props(allowed))),
            createdAt: now,
            updatedAt: now,
        };
        expect(toDomain(row as Parameters<typeof toDomain>[0]).toProps()).toEqual(props(allowed));
    });

    it('RF-008: pré-cadastro sem authSub faz a ida e volta com authSub nulo', () => {
        const pre = Profile.rehydrate({ ...props(null), authSub: null, firebaseUid: 'fb-1' });
        const row = { ...toPersistence(pre), createdAt: now, updatedAt: now };
        expect(row.authSub).toBeNull();
        expect(toDomain(row as Parameters<typeof toDomain>[0]).toProps().authSub).toBeNull();
    });
});
