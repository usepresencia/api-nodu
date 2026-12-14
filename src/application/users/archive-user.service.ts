/**
 * Caso de uso: o administrador arquiva (exclusão lógica) uma pessoa.
 *
 * @module archive-user.service
 * @author presencia.com.br
 */
import { profileAudit } from '@/application/profiles/profile-audit.js';
import { productRole } from '@/domain/access/product-role.policy.js';
import { assertNotSelfLockout } from '@/domain/access/self-protection.policy.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { profileNotFound } from '@/domain/profiles/profile.errors.js';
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

/** Arquiva a pessoa, audita e a tira da lista de membros da NODU. */
@Injectable()
export class ArchiveUserService {
    constructor(
        @Inject(PROFILE_REPOSITORY) private readonly profiles: IProfileRepository,
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(PRODUCT_MEMBERSHIP) private readonly membership: IProductMembership,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    /**
     * Arquiva a pessoa e grava a auditoria na mesma transação.
     *
     * @throws DomainError `NOT_FOUND` se a pessoa não existe; `CONFLICT` se o ator arquivaria a si mesmo
     */
    async execute(actorId: string, userId: string): Promise<Profile> {
        const profile = await this.profiles.findById(userId);
        if (!profile) throw profileNotFound();

        assertNotSelfLockout(actorId, profile, {
            roles: profile.roles,
            active: profile.active,
            archived: true,
        });

        profile.archive(this.clock.now());
        await this.unitOfWork.run(async ({ profiles, audit }) => {
            await profiles.save(profile);
            await audit.append(profileAudit(profile, actorId));
        });
        if (profile.firebaseUid) {
            await this.membership.sync(
                profile.firebaseUid,
                productRole(profile.roles, profile.isBlocked()),
            );
        }
        return profile;
    }
}
