/**
 * Grava a mudança de um perfil com a auditoria.
 *
 * @module commit-profile-change
 * @author presencia.com.br
 */
import { profileAudit } from '@/application/profiles/profile-audit.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import type {
    IUnitOfWork,
    TransactionalRepositories,
} from '@/domain/repositories/unit-of-work.interface.js';

/** Grava o perfil (`save` ou `insert`) e a auditoria da empresa numa só transação. */
export async function commitProfileChange(
    deps: { unitOfWork: IUnitOfWork },
    workspaceId: string,
    profile: Profile,
    actorId: string,
    origin: 'user' | 'integration' = 'user',
): Promise<void> {
    await deps.unitOfWork.run(repos =>
        commitProfileChangeIn(repos, workspaceId, profile, actorId, 'save', origin),
    );
}
/** Grava usando a transação já aberta, calculando a auditoria antes da persistência. */
export async function commitProfileChangeIn(
    repos: TransactionalRepositories,
    workspaceId: string,
    profile: Profile,
    actorId: string | null,
    write: 'save' | 'insert' | 'createIfAbsent' = 'save',
    origin: 'user' | 'integration' = 'user',
): Promise<Profile> {
    const entry = profileAudit(profile, actorId, origin);
    if (write === 'createIfAbsent') {
        const stored = await repos.profiles.createIfAbsent(workspaceId, profile);
        if (stored.id === profile.id) await repos.audit.append(workspaceId, entry);
        return stored;
    }
    await repos.profiles[write](workspaceId, profile);
    await repos.audit.append(workspaceId, entry);
    return profile;
}
