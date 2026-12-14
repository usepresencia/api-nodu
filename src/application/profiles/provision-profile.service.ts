/**
 * Caso de uso: localizar ou criar o perfil de quem chega com um token válido.
 *
 * @module provision-profile.service
 * @author presencia.com.br
 */
import { INITIAL_ADMIN_EMAILS, parseInitialAdmins } from '@/config/initial-admins.config.js';
import { productRole } from '@/domain/access/product-role.policy.js';
import type { Role } from '@/domain/access/role.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { displayNameFrom } from '@/domain/profiles/profile-name.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import {
    type IProfileRepository,
    PROFILE_REPOSITORY,
} from '@/domain/repositories/profile.repository.interface.js';
import {
    type IProductMembership,
    PRODUCT_MEMBERSHIP,
} from '@/domain/workspaces/product-membership.gateway.js';
import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

/** Dados da pessoa autenticada pelo login central. */
export type AuthenticatedIdentity = {
    sub: string;
    firebaseUid: string;
    email?: string;
    emailVerified: boolean;
    name?: string;
};

/** Devolve o perfil do `sub`, criando-o no primeiro acesso. */
@Injectable()
export class ProvisionProfileService {
    private readonly initialAdmins: Set<string>;

    constructor(
        @Inject(PROFILE_REPOSITORY) private readonly profiles: IProfileRepository,
        @Inject(CLOCK) private readonly clock: IClock,
        @Inject(PRODUCT_MEMBERSHIP) private readonly membership: IProductMembership,
        @Inject(INITIAL_ADMIN_EMAILS) initialAdmins: string | undefined,
    ) {
        this.initialAdmins = parseInitialAdmins(initialAdmins);
    }

    /**
     * Localiza ou cria o perfil; conta nova com e-mail verificado já cadastrado é vinculada a ele.
     *
     * @throws DomainError `ACCESS_NOT_GRANTED` sem e-mail; `CONFLICT` com e-mail já usado e não verificado
     */
    async execute(identity: AuthenticatedIdentity): Promise<Profile> {
        if (!identity.email) {
            throw new DomainError(
                ErrorCode.ACCESS_NOT_GRANTED,
                'Sua conta não informou um e-mail. Fale com o administrador.',
            );
        }
        const email = identity.email.toLowerCase();
        const existing = await this.profiles.findByAuthSub(identity.sub);
        if (existing) {
            const refreshed = await this.refreshEmail(existing, email, identity.emailVerified);
            return refreshed.firebaseUid ? refreshed : this.attachFirebaseUid(refreshed, identity);
        }

        const sameEmail = await this.profiles.findByEmail(email);
        if (sameEmail) return this.syncMembership(await this.relink(sameEmail, identity));

        const created = await this.profiles.createIfAbsent(
            Profile.create({
                id: randomUUID(),
                authSub: identity.sub,
                firebaseUid: identity.firebaseUid,
                email,
                name: displayNameFrom(identity.name, email),
                roles: this.initialRoles(email, identity.emailVerified),
                now: this.clock.now(),
            }),
        );
        return this.syncMembership(created);
    }

    private async syncMembership(profile: Profile): Promise<Profile> {
        if (profile.firebaseUid) {
            await this.membership.sync(
                profile.firebaseUid,
                productRole(profile.roles, profile.isBlocked()),
            );
        }
        return profile;
    }

    private async attachFirebaseUid(
        profile: Profile,
        identity: AuthenticatedIdentity,
    ): Promise<Profile> {
        profile.attachFirebaseUid(identity.firebaseUid, this.clock.now());
        await this.profiles.save(profile);
        return this.syncMembership(profile);
    }

    private async relink(profile: Profile, identity: AuthenticatedIdentity): Promise<Profile> {
        if (!identity.emailVerified) {
            throw new DomainError(
                ErrorCode.CONFLICT,
                'Já existe um perfil com este e-mail. Fale com o administrador.',
            );
        }
        profile.relink(identity.sub, identity.firebaseUid, this.clock.now());
        await this.profiles.save(profile);
        return profile;
    }

    private async refreshEmail(
        profile: Profile,
        email: string,
        emailVerified: boolean,
    ): Promise<Profile> {
        if (!emailVerified || profile.email === email) return profile;
        if (await this.profiles.findByEmail(email)) return profile;
        profile.changeEmail(email, this.clock.now());
        await this.profiles.save(profile);
        return profile;
    }

    private initialRoles(email: string, emailVerified: boolean): Role[] {
        return emailVerified && this.initialAdmins.has(email) ? ['admin'] : [];
    }
}
