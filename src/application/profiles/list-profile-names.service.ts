/**
 * Caso de uso: nomes de perfis para mostrar a autoria de registros.
 *
 * @module list-profile-names.service
 * @author presencia.com.br
 */
import { tooManyProfileIds } from '@/domain/profiles/profile.errors.js';
import {
    type IProfileRepository,
    PROFILE_REPOSITORY,
} from '@/domain/repositories/profile.repository.interface.js';
import { Inject, Injectable } from '@nestjs/common';

const MAX_IDS = 200;

/** Devolve só id e nome dos perfis pedidos. */
@Injectable()
export class ListProfileNamesService {
    constructor(@Inject(PROFILE_REPOSITORY) private readonly profiles: IProfileRepository) {}

    /**
     * Busca os nomes dos perfis da empresa, sem repetir ids.
     *
     * @throws DomainError `VALIDATION_ERROR` com mais de 200 ids
     */
    async execute(
        workspaceId: string,
        ids: readonly string[],
    ): Promise<{ id: string; name: string }[]> {
        const unique = [...new Set(ids)];
        if (unique.length > MAX_IDS) {
            throw tooManyProfileIds();
        }
        return this.profiles.findNames(workspaceId, unique);
    }
}
