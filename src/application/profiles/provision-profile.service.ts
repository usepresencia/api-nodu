/**
 * Caso de uso: localizar ou criar o perfil de quem chega com um token válido.
 *
 * @module provision-profile.service
 * @author presencia.com.br
 */
import { INITIAL_ADMIN_EMAILS, parseInitialAdmins } from '@/config/initial-admins.config.js';
import type { Role } from '@/domain/access/role.js';
import type { IClock } from '@/domain/clock.js';
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { displayNameFrom } from '@/domain/profiles/profile-name.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import type { IProfileRepository } from '@/domain/profiles/profile.repository.interface.js';
import { PROFILE_REPOSITORY } from '@/infrastructure/persistence/persistence.tokens.js';
import { CLOCK } from '@/infrastructure/time/time.tokens.js';
import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

/** Dados da pessoa autenticada pelo login central. */
export type AuthenticatedIdentity = {
    sub: string;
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
        @Inject(INITIAL_ADMIN_EMAILS) initialAdmins: string | undefined,
    ) {
        this.initialAdmins = parseInitialAdmins(initialAdmins);
    }

    /**
     * Localiza ou cria o perfil.
     *
     * @throws DomainError `UNAUTHORIZED` quando o token não traz e-mail
     */
    async execute(identity: AuthenticatedIdentity): Promise<Profile> {
        const existing = await this.profiles.findByAuthSub(identity.sub);
        if (existing) return existing;
        const { email } = identity;
        if (!email) {
            throw new DomainError(ErrorCode.UNAUTHORIZED, 'Sua conta não informou um e-mail.');
        }
        return this.profiles.createIfAbsent(
            Profile.create({
                id: randomUUID(),
                authSub: identity.sub,
                email,
                name: displayNameFrom(identity.name, email),
                roles: this.initialRoles(email, identity.emailVerified),
                now: this.clock.now(),
            }),
        );
    }

    private initialRoles(email: string, emailVerified: boolean): Role[] {
        return emailVerified && this.initialAdmins.has(email.toLowerCase()) ? ['admin'] : [];
    }
}
