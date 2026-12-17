/**
 * Trilha de auditoria sobre o Prisma.
 *
 * @module audit-log.prisma.repository
 * @author presencia.com.br
 */
import { toDomain, toPersistence } from './audit-log.prisma.mapper.js';

import type { AuditEntry } from '@/domain/audit/audit-entry.js';
import type {
    AuditRecord,
    IAuditLogRepository,
} from '@/domain/repositories/audit-log.repository.interface.js';
import type { Prisma } from '@prisma/client';

/** Implementação Prisma do `IAuditLogRepository`; só insere e lê. */
export class AuditLogPrismaRepository implements IAuditLogRepository {
    constructor(private readonly db: Prisma.TransactionClient) {}

    async append(workspaceId: string, entry: AuditEntry): Promise<void> {
        await this.db.auditLog.create({
            data: toPersistence(workspaceId, entry),
        });
    }

    async latest(workspaceId: string, limit: number): Promise<AuditRecord[]> {
        const rows = await this.db.auditLog.findMany({
            where: { workspaceId },
            orderBy: { id: 'desc' },
            take: limit,
        });
        return rows.map(toDomain);
    }
}
