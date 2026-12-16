/**
 * Caso de uso: ler os acessos mais recentes do registro do sistema.
 *
 * @module list-accesses.service
 * @author presencia.com.br
 */
import { namesById } from '@/application/audit/resolve-names.js';
import {
    ACCESS_LOG_REPOSITORY,
    type AccessRecord,
    type IAccessLogRepository,
} from '@/domain/repositories/access-log.repository.interface.js';
import {
    type IProfileRepository,
    PROFILE_REPOSITORY,
} from '@/domain/repositories/profile.repository.interface.js';
import { Inject, Injectable } from '@nestjs/common';

const LIMIT = 80;

/** Acesso com o nome da pessoa (nulo se não há perfil ou ele não existe mais). */
export type AccessItem = AccessRecord & { profile: { id: string; name: string } | null };

/** Lista os 80 acessos mais recentes da empresa. */
@Injectable()
export class ListAccessesService {
    constructor(
        @Inject(ACCESS_LOG_REPOSITORY) private readonly accessLog: IAccessLogRepository,
        @Inject(PROFILE_REPOSITORY) private readonly profiles: IProfileRepository,
    ) {}

    /** Do mais novo para o mais antigo, com a pessoa resolvida. */
    async execute(workspaceId: string): Promise<AccessItem[]> {
        const records = await this.accessLog.latest(workspaceId, LIMIT);
        const names = await namesById(
            this.profiles,
            workspaceId,
            records.map(r => r.profileId),
        );
        return records.map(r => ({
            ...r,
            profile: (r.profileId && names.get(r.profileId)) || null,
        }));
    }
}
