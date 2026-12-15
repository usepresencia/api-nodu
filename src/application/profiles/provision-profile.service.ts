/**
 * Caso de uso: localizar ou criar o perfil de quem chega com um token válido.
 *
 * @module provision-profile.service
 * @author presencia.com.br
 */
import { INITIAL_OWNER_EMAILS, parseInitialOwners } from '@/application/profiles/initial-owners.js';
import { profileAudit } from '@/application/profiles/profile-audit.js';
import { productRole } from '@/domain/access/product-role.policy.js';
import type { Role } from '@/domain/access/role.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { displayNameFrom } from '@/domain/profiles/profile-name.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import { emailNotVerified } from '@/domain/profiles/profile.errors.js';
import {
    type IProfileRepository,
    PROFILE_REPOSITORY,
} from '@/domain/repositories/profile.repository.interface.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import {
    type IProductMembership,
    PRODUCT_MEMBERSHIP,
} from '@/domain/workspaces/product-membership.gateway.js';
import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

const isConflict = (error: unknown) =>
    error instanceof DomainError && error.code === ErrorCode.CONFLICT;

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
    private readonly initialOwners: Set<string>;

    constructor(
        @Inject(PROFILE_REPOSITORY) private readonly profiles: IProfileRepository,
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(CLOCK) private readonly clock: IClock,
        @Inject(PRODUCT_MEMBERSHIP) private readonly membership: IProductMembership,
        @Inject(INITIAL_OWNER_EMAILS) initialOwners: string | undefined,
    ) {
        this.initialOwners = parseInitialOwners(initialOwners);
    }

    /**
     * Localiza ou cria o perfil; conta nova com e-mail verificado já cadastrado é vinculada a ele.
     *
     * @throws DomainError `ACCESS_NOT_GRANTED` sem e-mail; `EMAIL_NOT_VERIFIED` com e-mail já cadastrado e não verificado
     */
    async execute(identity: AuthenticatedIdentity): Promise<Profile> {
        if (!identity.email) {
            throw new DomainError(
                ErrorCode.ACCESS_NOT_GRANTED,
                'Sua conta não informou um e-mail. Fale com o responsável pelo acesso.',
            );
        }
        const email = identity.email.toLowerCase();
        const existing = await this.profiles.findByAuthSub(identity.sub);
        if (existing) return this.updateExisting(existing, email, identity);

        const sameEmail = await this.profiles.findByEmail(email);
        if (sameEmail) return this.syncMembership(await this.relink(sameEmail, identity));

        const draft = Profile.create({
            id: randomUUID(),
            authSub: identity.sub,
            firebaseUid: identity.firebaseUid,
            email,
            name: displayNameFrom(identity.name, email),
            roles: this.initialRoles(email, identity.emailVerified),
            now: this.clock.now(),
        });
        const created = await this.unitOfWork.run(async ({ profiles, audit }) => {
            const stored = await profiles.createIfAbsent(draft);
            // Só audita quando esta chamada criou; se outro acesso criou antes, não há mudança nossa.
            if (stored.id === draft.id) await audit.append(profileAudit(draft, draft.id));
            return stored;
        });
        return this.syncMembership(created);
    }

    private async updateExisting(
        profile: Profile,
        email: string,
        identity: AuthenticatedIdentity,
    ): Promise<Profile> {
        try {
            const refreshed = await this.refreshEmail(profile, email, identity.emailVerified);
            return refreshed.firebaseUid
                ? refreshed
                : await this.attachFirebaseUid(refreshed, identity);
        } catch (error) {
            const current = isConflict(error)
                ? await this.profiles.findByAuthSub(identity.sub)
                : null;
            if (!current) throw error;
            return current;
        }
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
        await this.saveWithAudit(profile);
        return this.syncMembership(profile);
    }

    private async relink(profile: Profile, identity: AuthenticatedIdentity): Promise<Profile> {
        if (!identity.emailVerified) {
            throw emailNotVerified();
        }
        const previousUid = profile.firebaseUid;
        profile.relink(identity.sub, identity.firebaseUid, this.clock.now());
        await this.saveWithAudit(profile);
        if (previousUid && previousUid !== identity.firebaseUid) {
            await this.membership.sync(previousUid, null);
        }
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
        await this.saveWithAudit(profile);
        return profile;
    }

    /** Grava a mudança e a auditoria na mesma transação; o autor é a própria pessoa do acesso. */
    private async saveWithAudit(profile: Profile): Promise<void> {
        const entry = profileAudit(profile, profile.id);
        await this.unitOfWork.run(async ({ profiles, audit }) => {
            await profiles.save(profile);
            await audit.append(entry);
        });
    }

    private initialRoles(email: string, emailVerified: boolean): Role[] {
        return emailVerified && this.initialOwners.has(email) ? ['owner'] : [];
    }
}
