/**
 * Grava a mudança de um perfil com a auditoria.
 *
 * @module commit-profile-change
 * @author presencia.com.br
 */
import { profileAudit } from '@/application/profiles/profile-audit.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import type { IUnitOfWork } from '@/domain/repositories/unit-of-work.interface.js';

/** Grava o perfil (`save` ou `insert`) e a auditoria da empresa numa só transação. */
export async function commitProfileChange(
    deps: { unitOfWork: IUnitOfWork },
    workspaceId: string,
    profile: Profile,
    actorId: string,
    write: 'save' | 'insert' = 'save',
): Promise<void> {
    // A auditoria sai do estado lido antes da gravação: depois dela o repositório renova esse estado.
    const entry = profileAudit(profile, actorId);
    await deps.unitOfWork.run(async ({ profiles, audit }) => {
        await profiles[write](workspaceId, profile);
        await audit.append(workspaceId, entry);
    });
}
