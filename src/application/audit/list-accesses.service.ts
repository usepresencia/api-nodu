/**
 * Caso de uso: ler os acessos mais recentes do registro do sistema.
 *
 * @module list-accesses.service
 * @author presencia.com.br
 */
import { AUDIT_PAGE_SIZE, withPeople } from '@/application/audit/audit-page.js';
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
        const records = await this.accessLog.latest(workspaceId, AUDIT_PAGE_SIZE);
        return withPeople(
            this.profiles,
            workspaceId,
            records,
            record => record.profileId,
            'profile',
        );
    }
}
