/**
 * Listagem da equipe, com o total de pessoas ativas.
 *
 * @module list-users.service
 * @author presencia.com.br
 */
import type { Profile } from '@/domain/profiles/profile.entity.js';
import {
    type IProfileRepository,
    PROFILE_REPOSITORY,
} from '@/domain/repositories/profile.repository.interface.js';
import { Inject, Injectable } from '@nestjs/common';

/** Lista os perfis da equipe da empresa. */
@Injectable()
export class ListUsersService {
    constructor(@Inject(PROFILE_REPOSITORY) private readonly profiles: IProfileRepository) {}

    /** Perfis arquivados ou não, por nome, e quantos perfis não arquivados estão ativos (qualquer filtro). */
    async execute(
        workspaceId: string,
        filter: { archived: boolean },
    ): Promise<{ users: Profile[]; activeCount: number }> {
        const [users, activeCount] = await Promise.all([
            this.profiles.list(workspaceId, filter),
            this.profiles.countActive(workspaceId),
        ]);
        return { users, activeCount };
    }
}
