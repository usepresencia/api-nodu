/**
 * Caso de uso: a pessoa troca o nome do próprio perfil.
 *
 * @module rename-own-profile.service
 * @author presencia.com.br
 */
import { profileAudit } from '@/application/profiles/profile-audit.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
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
        if (!profile) throw new DomainError(ErrorCode.NOT_FOUND, 'Nenhuma informação encontrada.');
        profile.rename(name, this.clock.now());
        const entry = profileAudit(profile, profile.id);
        await this.unitOfWork.run(async ({ profiles, audit }) => {
            await profiles.save(workspaceId, profile);
            await audit.append(workspaceId, entry);
        });
        return profile;
    }
}
