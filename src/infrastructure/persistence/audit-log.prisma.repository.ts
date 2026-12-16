/**
 * Trilha de auditoria sobre o Prisma.
 *
 * @module audit-log.prisma.repository
 * @author presencia.com.br
 */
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
            data: {
                workspaceId,
                actorId: entry.actorId,
                origin: entry.origin,
                entity: entry.entity,
                entityId: entry.entityId,
                action: entry.action,
                before: (entry.before ?? undefined) as Prisma.InputJsonValue | undefined,
                after: entry.after as Prisma.InputJsonValue,
            },
        });
    }

    async latest(workspaceId: string, limit: number): Promise<AuditRecord[]> {
        const rows = await this.db.auditLog.findMany({
            where: { workspaceId },
            orderBy: { id: 'desc' },
            take: limit,
        });
        return rows.map(row => ({
            id: row.id.toString(),
            createdAt: row.createdAt,
            actorId: row.actorId,
            origin: row.origin,
            entity: row.entity,
            entityId: row.entityId,
            action: row.action,
            before: row.before as Record<string, unknown> | null,
            after: row.after as Record<string, unknown>,
        }));
    }
}
