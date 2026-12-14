/**
 * Registro de acessos sobre o Prisma.
 *
 * @module access-log.prisma.repository
 * @author presencia.com.br
 */
import type {
    AccessEntry,
    AccessRecord,
    IAccessLogRepository,
} from '@/domain/repositories/access-log.repository.interface.js';
import type { Prisma } from '@prisma/client';

/** Implementação Prisma do `IAccessLogRepository`; só insere e lê. */
export class AccessLogPrismaRepository implements IAccessLogRepository {
    constructor(private readonly db: Prisma.TransactionClient) {}

    async recordUnlessRecent(entry: AccessEntry, since: Date): Promise<boolean> {
        const recent = await this.db.accessLog.findFirst({
            where: {
                kind: entry.kind,
                who: entry.who,
                profileId: entry.profileId,
                device: entry.device,
                ipPrefix: entry.ipPrefix,
                occurredAt: { gte: since },
            },
            select: { id: true },
        });
        if (recent) return false;
        await this.db.accessLog.create({ data: entry });
        return true;
    }

    async latest(limit: number): Promise<AccessRecord[]> {
        return this.db.accessLog.findMany({
            orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
            take: limit,
        });
    }
}
