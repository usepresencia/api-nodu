/**
 * Caso de uso: o proprietário arquiva (exclusão lógica) uma pessoa.
 *
 * @module archive-user.service
 * @author presencia.com.br
 */
import { commitProfileChange } from '@/application/profiles/commit-profile-change.js';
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

/** Arquiva a pessoa, audita. */
@Injectable()
export class ArchiveUserService {
    constructor(
        @Inject(PROFILE_REPOSITORY) private readonly profiles: IProfileRepository,
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    /**
     * Arquiva a pessoa e grava a auditoria na mesma transação.
     *
     * @throws DomainError `NOT_FOUND` se a pessoa não existe; `CONFLICT` se o ator arquivaria a si mesmo
     */
    async execute(workspaceId: string, actorId: string, userId: string): Promise<Profile> {
        const profile = await this.profiles.findById(workspaceId, userId);
        if (!profile) throw profileNotFound();

        assertNotSelfLockout(actorId, profile, {
            roles: profile.roles,
            active: profile.active,
            archived: true,
        });

        if (!profile.archive(this.clock.now())) return profile;
        await commitProfileChange({ unitOfWork: this.unitOfWork }, workspaceId, profile, actorId);
        return profile;
    }
}
