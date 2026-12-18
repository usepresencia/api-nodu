/**
 * Auditoria de entidades pelos campos definidos por cada contexto.
 *
 * @module entity-audit
 * @author presencia.com.br
 */
import { auditOf, type AuditOrigin } from '@/domain/audit/audit-entry.js';
/** Configura a auditoria de uma entidade. */
export const entityAudit =
    <T extends { id: string }>(entity: string, snapshot: (value: T) => Record<string, unknown>) =>
    (actorId: string, before: T | null, after: T, origin: AuditOrigin = 'user') =>
        auditOf({
            actorId,
            origin,
            entity,
            entityId: after.id,
            before: before && snapshot(before),
            after: snapshot(after),
        });
