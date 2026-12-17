/**
 * Eventos de acesso recebidos, sobre o Prisma.
 *
 * @module access-event.prisma.repository
 * @author presencia.com.br
 */
import type { IAccessEventRepository } from '@/domain/repositories/access-event.repository.interface.js';
import type { Prisma } from '@prisma/client';

/** Implementação Prisma do `IAccessEventRepository`. */
export class AccessEventPrismaRepository implements IAccessEventRepository {
    constructor(private readonly db: Prisma.TransactionClient) {}

    async record(
        workspaceId: string,
        event: { id: string; identityId: string; occurredAt: Date },
    ): Promise<boolean> {
        // ON CONFLICT DO NOTHING: uma entrega simultânea do mesmo id espera o commit desta e não grava.
        const { count } = await this.db.accessEventApplied.createMany({
            data: [
                {
                    eventId: event.id,
                    workspaceId,
                    identityId: event.identityId,
                    occurredAt: event.occurredAt,
                },
            ],
            skipDuplicates: true,
        });
        return count === 1;
    }

    async latestOccurredAt(
        workspaceId: string,
        identityId: string,
        exceptId?: string,
    ): Promise<Date | null> {
        const row = await this.db.accessEventApplied.findFirst({
            where: { workspaceId, identityId, ...(exceptId ? { eventId: { not: exceptId } } : {}) },
            orderBy: { occurredAt: 'desc' },
            select: { occurredAt: true },
        });
        return row?.occurredAt ?? null;
    }

    async prune(before: Date): Promise<number> {
        const obsolete = await this.db.$queryRaw<{ event_id: string }[]>`
            SELECT old.event_id FROM access_events_applied AS old
            WHERE old.occurred_at < ${before}
              AND EXISTS (
                  SELECT 1 FROM access_events_applied AS newer
                  WHERE newer.workspace_id = old.workspace_id
                    AND newer.identity_id = old.identity_id
                    AND (newer.occurred_at > old.occurred_at
                         OR (newer.occurred_at = old.occurred_at AND newer.event_id > old.event_id))
              ) FOR UPDATE OF old`;
        let removed = 0;
        for (let offset = 0; offset < obsolete.length; offset += 1000) {
            const { count } = await this.db.accessEventApplied.deleteMany({
                where: {
                    eventId: { in: obsolete.slice(offset, offset + 1000).map(row => row.event_id) },
                },
            });
            removed += count;
        }
        return removed;
    }
}
