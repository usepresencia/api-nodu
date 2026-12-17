/**
 * Caso de uso: o proprietário restaura uma pessoa arquivada.
 *
 * @module restore-user.service
 * @author presencia.com.br
 */
import { commitProfileChange } from '@/application/profiles/commit-profile-change.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { profileNotFound } from '@/domain/profiles/profile.errors.js';
import {
    type IProfileRepository,
    PROFILE_REPOSITORY,
} from '@/domain/repositories/profile.repository.interface.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { Inject, Injectable } from '@nestjs/common';

/** Tira a pessoa do arquivo e audita. */
@Injectable()
export class RestoreUserService {
    constructor(
        @Inject(PROFILE_REPOSITORY) private readonly profiles: IProfileRepository,
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    /**
     * Restaura a pessoa e grava a auditoria na mesma transação.
     *
     * @throws DomainError `NOT_FOUND` se a pessoa não existe
     */
    async execute(workspaceId: string, actorId: string, userId: string): Promise<Profile> {
        const profile = await this.profiles.findById(workspaceId, userId);
        if (!profile) throw profileNotFound();

        if (!profile.restore(this.clock.now())) return profile;
        await commitProfileChange({ unitOfWork: this.unitOfWork }, workspaceId, profile, actorId);
        return profile;
    }
}
