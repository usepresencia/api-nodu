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

    async record(event: { id: string; identityId: string; occurredAt: Date }): Promise<boolean> {
        // ON CONFLICT DO NOTHING: uma entrega simultânea do mesmo id espera o commit desta e não grava.
        const { count } = await this.db.accessEventApplied.createMany({
            data: [
                { eventId: event.id, identityId: event.identityId, occurredAt: event.occurredAt },
            ],
            skipDuplicates: true,
        });
        return count === 1;
    }

    async latestOccurredAt(identityId: string, exceptId: string): Promise<Date | null> {
        const row = await this.db.accessEventApplied.findFirst({
            where: { identityId, eventId: { not: exceptId } },
            orderBy: { occurredAt: 'desc' },
            select: { occurredAt: true },
        });
        return row?.occurredAt ?? null;
    }
}
