/**
 * Caso de uso: a pessoa troca o nome do próprio perfil.
 *
 * @module rename-own-profile.service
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

/** Renomeia o perfil da própria pessoa. */
@Injectable()
export class RenameOwnProfileService {
    constructor(
        @Inject(PROFILE_REPOSITORY) private readonly profiles: IProfileRepository,
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    /**
     * Troca o nome e grava junto com a auditoria.
     *
     * @throws DomainError `NOT_FOUND` sem perfil; `PROFILE_NAME_INVALID` com nome inválido
     */
    async execute(workspaceId: string, profileId: string, name: string): Promise<Profile> {
        const profile = await this.profiles.findById(workspaceId, profileId);
        if (!profile) throw profileNotFound();
        profile.rename(name, this.clock.now());
        await commitProfileChange(
            { unitOfWork: this.unitOfWork },
            workspaceId,
            profile,
            profile.id,
        );
        return profile;
    }
}
