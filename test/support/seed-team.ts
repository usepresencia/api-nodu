/**
 * Equipe mínima dos testes unitários dos casos de uso de usuários: um proprietário e uma pessoa de vendas.
 *
 * @module seed-team
 * @author presencia.com.br
 */
import type { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { aProfile } from './profile-builder.js';

/** Grava na empresa `owner-1` (proprietário) e `p1` (sales), ambos pré-cadastrados sem vínculo de identidade (`authSub: null`). */
export async function seedTeam(
    repo: InMemoryProfileRepository,
    workspaceId: string,
    now: Date,
): Promise<void> {
    for (const [id, roles] of [
        ['owner-1', ['owner']],
        ['p1', ['sales']],
    ] as const) {
        await repo.insert(
            workspaceId,
            aProfile({
                authSub: null,
                id,
                workspaceId,
                email: `${id}@x.com`,
                name: id,
                roles: [...roles],
                now,
            }),
        );
    }
}
