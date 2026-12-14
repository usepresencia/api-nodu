/**
 * Caso de uso: o administrador restaura uma pessoa arquivada.
 *
 * @module restore-user.service
 * @author presencia.com.br
 */
import { profileAudit } from '@/application/profiles/profile-audit.js';
import { productRole } from '@/domain/access/product-role.policy.js';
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

/** Tira a pessoa do arquivo, audita e regrava o membro da NODU. */
@Injectable()
export class RestoreUserService {
    constructor(
        @Inject(PROFILE_REPOSITORY) private readonly profiles: IProfileRepository,
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(PRODUCT_MEMBERSHIP) private readonly membership: IProductMembership,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    /**
     * Restaura a pessoa e grava a auditoria na mesma transação.
     *
     * @throws DomainError `NOT_FOUND` se a pessoa não existe
     */
    async execute(actorId: string, userId: string): Promise<Profile> {
        const profile = await this.profiles.findById(userId);
        if (!profile) throw profileNotFound();

        profile.restore(this.clock.now());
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
