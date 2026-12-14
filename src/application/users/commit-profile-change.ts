/**
 * Grava a mudança de um perfil com a auditoria e sincroniza o membro da NODU.
 *
 * @module commit-profile-change
 * @author presencia.com.br
 */
import { profileAudit } from '@/application/profiles/profile-audit.js';
import { productRole } from '@/domain/access/product-role.policy.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import type { IUnitOfWork } from '@/domain/repositories/unit-of-work.interface.js';
import type { IProductMembership } from '@/domain/workspaces/product-membership.gateway.js';

/**
 * Grava o perfil (`save` ou `insert`) e a auditoria numa só transação e, depois do commit,
 * regrava o membro quando há `firebaseUid` (inativo ou arquivado sai da lista).
 */
export async function commitProfileChange(
    deps: { unitOfWork: IUnitOfWork; membership: IProductMembership },
    profile: Profile,
    actorId: string,
    write: 'save' | 'insert' = 'save',
): Promise<void> {
    // A auditoria sai do estado lido antes da gravação: depois dela o repositório renova esse estado.
    const entry = profileAudit(profile, actorId);
    await deps.unitOfWork.run(async ({ profiles, audit }) => {
        await profiles[write](profile);
        await audit.append(entry);
    });
    if (profile.firebaseUid) {
        await deps.membership.sync(
            profile.firebaseUid,
            productRole(profile.roles, profile.isBlocked()),
        );
    }
}
