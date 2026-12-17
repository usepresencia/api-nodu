/**
 * Sincronização do vínculo e do e-mail verificado do perfil.
 * @module sync-profile-identity
 * @author presencia.com.br
 */
import { commitProfileChange } from '@/application/profiles/commit-profile-change.js';
import { emailOwnedByOtherAccess } from '@/domain/access/access.errors.js';
import type { VerifiedPerson } from '@/domain/auth/access-token.gateway.js';
import { type IClock } from '@/domain/clock.js';
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import { emailInUse } from '@/domain/profiles/profile.errors.js';
import { type IProfileRepository } from '@/domain/repositories/profile.repository.interface.js';
import { type IUnitOfWork } from '@/domain/repositories/unit-of-work.interface.js';

const isConflict = (error: unknown) =>
    error instanceof DomainError && error.code === ErrorCode.CONFLICT;
type AuthenticatedIdentity = Omit<VerifiedPerson, 'tenant'>;
/** Sincroniza o vínculo e e-mail com o login central. */
export class ProfileIdentitySync {
    constructor(
        private readonly profiles: IProfileRepository,
        private readonly unitOfWork: IUnitOfWork,
        private readonly clock: IClock,
    ) {}
    /** Vincula perfil sem identidade ao e-mail verificado. */
    async link(
        workspaceId: string,
        profile: Profile,
        identity: AuthenticatedIdentity,
    ): Promise<Profile> {
        if (!identity.emailVerified) throw emailInUse();
        if (profile.authSub !== null) {
            throw emailOwnedByOtherAccess();
        }
        profile.relink(identity.sub, this.clock.now());
        await this.saveWithAudit(workspaceId, profile);
        return profile;
    }

    /** Atualiza o e-mail verificado e recupera o vencedor de edição concorrente. */
    async updateExisting(
        workspaceId: string,
        profile: Profile,
        email: string,
        identity: AuthenticatedIdentity,
    ): Promise<Profile> {
        try {
            const refreshed = await this.refreshEmail(
                workspaceId,
                profile,
                email,
                identity.emailVerified,
            );
            return refreshed;
        } catch (error) {
            const current = isConflict(error)
                ? await this.profiles.findByAuthSub(workspaceId, identity.sub)
                : null;
            if (!current) throw error;
            return current;
        }
    }

    private async refreshEmail(
        workspaceId: string,
        profile: Profile,
        email: string,
        emailVerified: boolean,
    ): Promise<Profile> {
        if (!emailVerified || profile.email === email) return profile;
        if (await this.profiles.findByEmail(workspaceId, email)) return profile;
        profile.changeEmail(email, this.clock.now());
        await this.saveWithAudit(workspaceId, profile);
        return profile;
    }

    /** Grava a mudança e a auditoria na mesma transação; o autor é a própria pessoa do acesso. */
    private async saveWithAudit(workspaceId: string, profile: Profile): Promise<void> {
        await commitProfileChange(
            { unitOfWork: this.unitOfWork },
            workspaceId,
            profile,
            profile.id,
        );
    }
}
