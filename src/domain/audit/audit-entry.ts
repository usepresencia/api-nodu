/**
 * Registro de auditoria de uma mudança (RN-034): quem, de onde, o quê, antes e depois.
 *
 * @module audit-entry
 * @author presencia.com.br
 */

/** De onde partiu a mudança. */
export type AuditOrigin = 'user' | 'client_link' | 'cron' | 'integration';

/** Tipo da mudança registrada. */
export type AuditAction = 'insert' | 'update';

/** Uma linha da trilha de auditoria, antes de gravada. */
export type AuditEntry = {
    actorId: string | null;
    origin: AuditOrigin;
    entity: string;
    entityId: string;
    action: AuditAction;
    before: Record<string, unknown> | null;
    after: Record<string, unknown>;
};

type AuditInput = Omit<AuditEntry, 'action'>;

const plain = (snapshot: Record<string, unknown>): Record<string, unknown> =>
    Object.fromEntries(
        Object.entries(snapshot).map(([key, value]) => [
            key,
            value instanceof Date ? value.toISOString() : value,
        ]),
    );

/** Monta a entrada: `insert` sem `before`, `update` com ele; datas viram texto ISO. */
export function auditOf(input: AuditInput): AuditEntry {
    return {
        ...input,
        action: input.before === null ? 'insert' : 'update',
        before: input.before === null ? null : plain(input.before),
        after: plain(input.after),
    };
}
