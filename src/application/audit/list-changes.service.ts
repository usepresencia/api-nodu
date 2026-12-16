/**
 * Caso de uso: ler as alterações mais recentes do registro do sistema.
 *
 * @module list-changes.service
 * @author presencia.com.br
 */
import { namesById } from '@/application/audit/resolve-names.js';
import {
    AUDIT_LOG_REPOSITORY,
    type AuditRecord,
    type IAuditLogRepository,
} from '@/domain/repositories/audit-log.repository.interface.js';
import {
    type IProfileRepository,
    PROFILE_REPOSITORY,
} from '@/domain/repositories/profile.repository.interface.js';
import { Inject, Injectable } from '@nestjs/common';

const LIMIT = 80;

/** Alteração com o nome de quem a fez (nulo se não há autor ou ele não existe mais). */
export type ChangeItem = AuditRecord & { actor: { id: string; name: string } | null };

/** Lista as 80 alterações mais recentes da empresa. */
@Injectable()
export class ListChangesService {
    constructor(
        @Inject(AUDIT_LOG_REPOSITORY) private readonly audit: IAuditLogRepository,
        @Inject(PROFILE_REPOSITORY) private readonly profiles: IProfileRepository,
    ) {}

    /** Da mais nova para a mais antiga, com o autor resolvido. */
    async execute(workspaceId: string): Promise<ChangeItem[]> {
        const records = await this.audit.latest(workspaceId, LIMIT);
        const names = await namesById(
            this.profiles,
            workspaceId,
            records.map(r => r.actorId),
        );
        return records.map(r => ({
            ...r,
            actor: (r.actorId && names.get(r.actorId)) || null,
        }));
    }
}
