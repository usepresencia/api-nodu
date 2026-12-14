/**
 * Equipe mínima dos testes unitários dos casos de uso de usuários: um admin e uma pessoa de vendas.
 *
 * @module seed-team
 * @author presencia.com.br
 */
import { Profile } from '@/domain/profiles/profile.entity.js';
import type { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';

/** Grava `admin-1` (admin) e `p1` (sales), ambos pré-cadastrados com `fb-<id>` como uid. */
export async function seedTeam(repo: InMemoryProfileRepository, now: Date): Promise<void> {
    for (const [id, roles] of [
        ['admin-1', ['admin']],
        ['p1', ['sales']],
    ] as const) {
        await repo.insert(
            Profile.preRegister({
                id,
                email: `${id}@x.com`,
                name: id,
                roles: [...roles],
                firebaseUid: `fb-${id}`,
                now,
            }),
        );
    }
}
