/**
 * Conversão dos registros de audit-log entre domínio e Prisma.
 *
 * @module audit-log.prisma.mapper
 * @author presencia.com.br
 */
import type { AuditEntry } from '@/domain/audit/audit-entry.js';
import type { AuditRecord } from '@/domain/repositories/audit-log.repository.interface.js';
import type { AuditLog, Prisma } from '@prisma/client';
/** Converte uma entrada de auditoria em dados de inserção. */
export function toPersistence(workspaceId: string, entry: AuditEntry) {
    return {
        workspaceId,
        actorId: entry.actorId,
        origin: entry.origin,
        entity: entry.entity,
        entityId: entry.entityId,
        action: entry.action,
        before: (entry.before ?? undefined) as Prisma.InputJsonValue | undefined,
        after: entry.after as Prisma.InputJsonValue,
    };
}
/** Converte a linha de auditoria no registro de domínio. */
export function toDomain(row: AuditLog): AuditRecord {
    return {
        id: row.id.toString(),
        createdAt: row.createdAt,
        actorId: row.actorId,
        origin: row.origin,
        entity: row.entity,
        entityId: row.entityId,
        action: row.action,
        before: row.before as Record<string, unknown> | null,
        after: row.after as Record<string, unknown>,
    };
}
