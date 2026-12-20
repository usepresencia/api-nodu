/**
 * Registro idempotente e retenção dos eventos de acesso.
 * @module access-event-ledger
 * @author presencia.com.br
 */
import type { AccessEvent } from '@/domain/access/access-event.js';
import type { TransactionalRepositories } from '@/domain/repositories/unit-of-work.interface.js';
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
/** Registra o evento uma vez e preserva a ordem por identidade. */
export async function registerOnce(
    repos: TransactionalRepositories,
    workspaceId: string,
    event: AccessEvent,
    now: Date,
): Promise<'new' | 'duplicate' | 'stale'> {
    const identityId = event.identityId!;
    const { accessEvents } = repos;
    if (
        !(await accessEvents.record(workspaceId, {
            id: event.id,
            identityId,
            occurredAt: event.occurredAt,
        }))
    ) {
        return 'duplicate';
    }
    await accessEvents.prune(new Date(now.getTime() - RETENTION_MS));
    const latest = await accessEvents.latestOccurredAt(workspaceId, identityId, event.id);
    if (latest && latest > event.occurredAt) return 'stale';
    return 'new';
}
