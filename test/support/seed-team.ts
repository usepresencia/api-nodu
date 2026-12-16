/**
 * Equipe mínima dos testes unitários dos casos de uso de usuários: um proprietário e uma pessoa de vendas.
 *
 * @module seed-team
 * @author presencia.com.br
 */
import { Profile } from '@/domain/profiles/profile.entity.js';
import type { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';

/** Grava na empresa `owner-1` (proprietário) e `p1` (sales), ambos pré-cadastrados com `fb-<id>` como uid. */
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
            Profile.preRegister({
                id,
                workspaceId,
                email: `${id}@x.com`,
                name: id,
                roles: [...roles],
                firebaseUid: `fb-${id}`,
                now,
            }),
        );
    }
}
