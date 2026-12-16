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

    prune(workspaceId: string, before: Date): Promise<number> {
        // Mantém o último de cada identity_id (desempate pelo event_id) para o `stale` continuar certo.
        return this.db.$executeRaw`
            DELETE FROM access_events_applied AS old
            WHERE old.workspace_id = ${workspaceId}::uuid
              AND old.occurred_at < ${before}
              AND EXISTS (
                  SELECT 1 FROM access_events_applied AS newer
                  WHERE newer.workspace_id = old.workspace_id
                    AND newer.identity_id = old.identity_id
                    AND (newer.occurred_at > old.occurred_at
                         OR (newer.occurred_at = old.occurred_at AND newer.event_id > old.event_id))
              )`;
    }
}
