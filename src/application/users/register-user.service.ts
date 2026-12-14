/**
 * Caso de uso: o administrador pré-cadastra uma pessoa da equipe.
 *
 * @module register-user.service
 * @author presencia.com.br
 */
import { profileAudit } from '@/application/profiles/profile-audit.js';
import { productRole } from '@/domain/access/product-role.policy.js';
import type { Role } from '@/domain/access/role.js';
import {
    IDENTITY_ACCOUNTS,
    type IIdentityAccounts,
} from '@/domain/auth/identity-accounts.gateway.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { parseProfileName } from '@/domain/profiles/profile-name.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import { emailInUse } from '@/domain/profiles/profile.errors.js';
import {
    type IProfileRepository,
    PROFILE_REPOSITORY,
} from '@/domain/repositories/profile.repository.interface.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import {
    type IProductMembership,
    PRODUCT_MEMBERSHIP,
} from '@/domain/workspaces/product-membership.gateway.js';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

/** Pré-cadastra a pessoa, garante a conta dela no login central e a torna membro da NODU. */
@Injectable()
export class RegisterUserService {
    private readonly logger = new Logger(RegisterUserService.name);

    constructor(
        @Inject(PROFILE_REPOSITORY) private readonly profiles: IProfileRepository,
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(IDENTITY_ACCOUNTS) private readonly accounts: IIdentityAccounts,
        @Inject(PRODUCT_MEMBERSHIP) private readonly membership: IProductMembership,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    /**
     * Cria o perfil sem `authSub` (ligado no primeiro login) e grava a auditoria na mesma transação.
     *
     * @throws DomainError `PROFILE_NAME_INVALID` com nome inválido; `CONFLICT` se o e-mail já tem
     * perfil (arquivado ou não); `SERVICE_UNAVAILABLE` se a conta do login central não pôde ser garantida
     */
    async execute(
        actorId: string,
        input: { name: string; email: string; roles: Role[] },
    ): Promise<Profile> {
        const name = parseProfileName(input.name);
        const email = input.email.trim().toLowerCase();
        const roles = [...new Set(input.roles)];

        if (await this.profiles.findByEmail(email)) throw emailInUse();

        const { uid } = await this.ensureAccount(email, name);
        const profile = Profile.preRegister({
            id: randomUUID(),
            email,
            name,
            roles,
            firebaseUid: uid,
            now: this.clock.now(),
        });
        await this.unitOfWork.run(async ({ profiles, audit }) => {
            await profiles.insert(profile);
            await audit.append(profileAudit(profile, actorId));
        });
        await this.membership.sync(uid, productRole(roles, false));
        return profile;
    }

    private async ensureAccount(email: string, name: string): Promise<{ uid: string }> {
        try {
            return await this.accounts.ensureAccount(email, name);
        } catch (error) {
            this.logger.error(
                `Falha ao garantir a conta do login central: ${(error as Error).name}`,
            );
            throw new DomainError(
                ErrorCode.SERVICE_UNAVAILABLE,
                'Não foi possível concluir esta operação.',
            );
        }
    }
}
