/**
 * Caso de uso: a pessoa troca o nome do próprio perfil.
 *
 * @module rename-own-profile.service
 * @author presencia.com.br
 */
import type { IClock } from '@/domain/clock.js';
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import type { IProfileRepository } from '@/domain/profiles/profile.repository.interface.js';
import { PROFILE_REPOSITORY } from '@/infrastructure/persistence/persistence.tokens.js';
import { CLOCK } from '@/infrastructure/time/time.tokens.js';
import { Inject, Injectable } from '@nestjs/common';

/** Renomeia o perfil da própria pessoa. */
@Injectable()
export class RenameOwnProfileService {
    constructor(
        @Inject(PROFILE_REPOSITORY) private readonly profiles: IProfileRepository,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    /**
     * Troca o nome e grava.
     *
     * @throws DomainError `NOT_FOUND` sem perfil; `PROFILE_NAME_INVALID` com nome inválido
     */
    async execute(profileId: string, name: string): Promise<Profile> {
        const profile = await this.profiles.findById(profileId);
        if (!profile) throw new DomainError(ErrorCode.NOT_FOUND, 'Nenhuma informação encontrada.');
        profile.rename(name, this.clock.now());
        await this.profiles.save(profile);
        return profile;
    }
}
