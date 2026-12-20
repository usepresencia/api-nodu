/**
 * Contrato de persistência da trilha de auditoria.
 *
 * @module audit-log.repository.interface
 * @author presencia.com.br
 */
import type { AuditEntry } from '@/domain/audit/audit-entry.js';

/** Token de injeção do `IAuditLogRepository`. */
export const AUDIT_LOG_REPOSITORY = Symbol('IAuditLogRepository');

/** Entrada já gravada, com identificador e hora. */
export type AuditRecord = AuditEntry & { id: string; createdAt: Date };

/** Trilha somente inserção: não há como alterar nem apagar uma linha. */
export interface IAuditLogRepository {
    /** Acrescenta uma linha à trilha da empresa. */
    append(workspaceId: string, entry: AuditEntry): Promise<void>;
    /** As últimas linhas da empresa, da mais nova para a mais antiga. */
    latest(workspaceId: string, limit: number): Promise<AuditRecord[]>;
}
