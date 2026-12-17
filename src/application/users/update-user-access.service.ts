/**
 * Caso de uso: o proprietário troca papéis, situação e telas ocultas de uma pessoa.
 *
 * @module update-user-access.service
 * @author presencia.com.br
 */
import { commitProfileChange } from '@/application/profiles/commit-profile-change.js';
import type { Role } from '@/domain/access/role.js';
import type { Screen } from '@/domain/access/screen.js';
import { assertNotSelfLockout } from '@/domain/access/self-protection.policy.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { profileNotFound } from '@/domain/profiles/profile.errors.js';
import {
    type IProfileRepository,
    PROFILE_REPOSITORY,
} from '@/domain/repositories/profile.repository.interface.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { Inject, Injectable } from '@nestjs/common';

/** Edita os acessos da pessoa, audita. */
@Injectable()
export class UpdateUserAccessService {
    constructor(
        @Inject(PROFILE_REPOSITORY) private readonly profiles: IProfileRepository,
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    /**
     * Grava papéis e telas ocultas e a auditoria na mesma transação. A situação ativa não muda aqui:
     * ela vem do login central (webhook), para um evento de lá não desfazer um bloqueio feito só na
     * NODU.
     *
     * @throws DomainError `NOT_FOUND` se a pessoa não existe; `CONFLICT` se o ator tiraria o próprio acesso
     */
    async execute(
        workspaceId: string,
        actorId: string,
        userId: string,
        input: { roles: Role[]; hiddenScreens: Screen[] },
    ): Promise<Profile> {
        const profile = await this.profiles.findById(workspaceId, userId);
        if (!profile) throw profileNotFound();

        const roles = [...new Set(input.roles)];
        assertNotSelfLockout(actorId, profile, {
            roles,
            active: profile.active,
            archived: profile.archivedAt !== null,
        });

        profile.changeAccess(
            { roles, active: profile.active, hiddenScreens: [...new Set(input.hiddenScreens)] },
            this.clock.now(),
        );
        await commitProfileChange({ unitOfWork: this.unitOfWork }, workspaceId, profile, actorId);
        return profile;
    }
}
