/**
 * Contrato do repositório de perfis em memória: gravar um perfil de outra empresa é erro de
 * programação, como no repositório Prisma (coberto no teste e2e dele).
 *
 * @module profile.repository.workspace.spec
 * @author presencia.com.br
 */
import { Profile } from '@/domain/profiles/profile.entity.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';

const profileOf = (workspaceId: string) =>
    Profile.create({
        id: '11111111-1111-4111-8111-111111111111',
        workspaceId,
        authSub: 'sub-1',
        firebaseUid: null,
        email: 'ana@x.com',
        name: 'Ana',
        roles: [],
        now: new Date('2026-12-14T12:00:00.000Z'),
    });

describe('InMemoryProfileRepository com perfil de outra empresa', () => {
    it.each(['insert', 'save', 'createIfAbsent'] as const)(
        '%s lança erro de programação, não CONFLICT',
        async method => {
            const repo = new InMemoryProfileRepository();
            await expect(repo[method](OTHER_WS, profileOf(WS))).rejects.toThrow(
                new Error('O perfil não pertence à empresa informada.'),
            );
            expect(repo.rows.size).toBe(0);
        },
    );
});
