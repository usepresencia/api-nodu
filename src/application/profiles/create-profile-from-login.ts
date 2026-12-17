/**
 * Criação transacional do perfil no primeiro login.
 * @module create-profile-from-login
 * @author presencia.com.br
 */
import { commitProfileChangeIn } from '@/application/profiles/commit-profile-change.js';
import { seedWorkspaceDefaults } from '@/application/workspace/seed-workspace-defaults.js';
import type { Role } from '@/domain/access/role.js';
import { assertTokenIsCurrent } from '@/domain/access/token-freshness.policy.js';
import type { VerifiedPerson } from '@/domain/auth/access-token.gateway.js';
import { type IClock } from '@/domain/clock.js';
import { displayNameFrom } from '@/domain/profiles/profile-name.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import { type IUnitOfWork } from '@/domain/repositories/unit-of-work.interface.js';
import { randomUUID } from 'node:crypto';

type AuthenticatedIdentity = Omit<VerifiedPerson, 'tenant'>;
/** Cria atomicamente o perfil do primeiro login. */
export async function createProfileFromLogin(
    unitOfWork: IUnitOfWork,
    clock: IClock,
    identity: AuthenticatedIdentity,
    workspaceId: string,
    email: string,
    role: Role,
): Promise<Profile> {
    const draft = Profile.create({
        id: randomUUID(),
        workspaceId,
        authSub: identity.sub,
        email,
        name: displayNameFrom(identity.name, email),
        roles: [role],
        now: clock.now(),
    });
    return unitOfWork.run(async repos => {
        const { accessEvents } = repos;
        assertTokenIsCurrent(
            identity.issuedAt,
            identity.issuedAt
                ? await accessEvents.latestOccurredAt(workspaceId, identity.sub)
                : null,
        );
        const stored = await commitProfileChangeIn(
            repos,
            workspaceId,
            draft,
            draft.id,
            'createIfAbsent',
        );
        await seedWorkspaceDefaults(repos, workspaceId);
        return stored;
    });
}
