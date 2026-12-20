/**
 * Caso de uso: localizar ou criar o perfil de quem chega com um token válido.
 *
 * @module provision-profile.service
 * @author presencia.com.br
 */
import { accessBlocked, accessNotGranted, emailMissing } from '@/domain/access/access.errors.js';
import { roleInWorkspace } from '@/domain/access/membership.policy.js';
import { assertTokenIsCurrent } from '@/domain/access/token-freshness.policy.js';
import type { VerifiedPerson } from '@/domain/auth/access-token.gateway.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import { normalizeEmail } from '@/domain/profiles/profile-email.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import {
    type IProfileRepository,
    PROFILE_REPOSITORY,
} from '@/domain/repositories/profile.repository.interface.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { Inject, Injectable } from '@nestjs/common';
import { createProfileFromLogin } from './create-profile-from-login.js';
import { ProfileIdentitySync } from './sync-profile-identity.js';

type AuthenticatedIdentity = Omit<VerifiedPerson, 'tenant'>;

/**
 * Devolve o perfil de quem entra. O acesso vem do login central: sem vínculo com a empresa no
 * token, ninguém entra. Quem tem o vínculo e ainda não tem perfil (o login chegou antes do
 * webhook) ganha um com o papel do token.
 */
@Injectable()
export class ProvisionProfileService {
    constructor(
        @Inject(PROFILE_REPOSITORY) private readonly profiles: IProfileRepository,
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    /**
     * Localiza ou cria o perfil. Perfis, e-mails e contas são separados por empresa: a empresa do token decide o papel e onde o perfil mora.
     *
     * @throws DomainError `ACCESS_NOT_GRANTED` sem e-mail, sem vínculo com a empresa no token ou
     *   com o e-mail de outro acesso
     */
    async execute(identity: AuthenticatedIdentity, workspaceId: string): Promise<Profile> {
        const profile = await this.unitOfWork.run(
            async repos => {
                assertTokenIsCurrent(
                    identity.issuedAt,
                    identity.issuedAt
                        ? await repos.accessEvents.latestOccurredAt(workspaceId, identity.sub)
                        : null,
                );
                return this.provision(identity, workspaceId, repos.profiles, {
                    run: work => work(repos),
                });
            },
            { workspaceId, identityId: identity.sub },
        );
        if (profile.isBlocked()) throw accessBlocked();
        return profile;
    }

    private async provision(
        identity: AuthenticatedIdentity,
        workspaceId: string,
        profiles: IProfileRepository = this.profiles,
        unitOfWork: IUnitOfWork = this.unitOfWork,
    ): Promise<Profile> {
        if (!identity.email) {
            throw emailMissing();
        }
        const role = roleInWorkspace(identity.memberships, workspaceId);
        if (!role) throw accessNotGranted();
        const email = normalizeEmail(identity.email);
        const existing = await profiles.findByAuthSub(workspaceId, identity.sub);
        if (existing)
            return new ProfileIdentitySync(profiles, unitOfWork, this.clock).updateExisting(
                workspaceId,
                existing,
                email,
                identity,
            );

        const sameEmail = await profiles.findByEmail(workspaceId, email);
        // Da mesma conta: um acesso paralelo criou o perfil entre as duas buscas.
        if (sameEmail?.authSub === identity.sub)
            return new ProfileIdentitySync(profiles, unitOfWork, this.clock).updateExisting(
                workspaceId,
                sameEmail,
                email,
                identity,
            );
        if (sameEmail)
            return new ProfileIdentitySync(profiles, unitOfWork, this.clock).link(
                workspaceId,
                sameEmail,
                identity,
            );

        return createProfileFromLogin(unitOfWork, this.clock, identity, workspaceId, email, role);
    }
}
