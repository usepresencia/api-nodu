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
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';

/** Implementação Prisma do `IAccessLogRepository`; só insere e lê. */
export class AccessLogPrismaRepository implements IAccessLogRepository {
    constructor(private readonly prisma: PrismaService) {}

    /**
     * Consulta e grava dentro de uma transação com `pg_advisory_xact_lock` por pessoa: logins iguais
     * simultâneos esperam um ao outro e só o primeiro grava (RN-036), sem mudar o esquema.
     */
    recordUnlessRecent(entry: AccessEntry, since: Date): Promise<boolean> {
        return this.prisma.$transaction(async tx => {
            const key = `access_log:${entry.kind}:${entry.who}:${entry.profileId ?? ''}`;
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
            const recent = await tx.accessLog.findFirst({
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
            await tx.accessLog.create({ data: entry });
            return true;
        });
    }

    async latest(limit: number): Promise<AccessRecord[]> {
        return this.prisma.accessLog.findMany({
            orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
            take: limit,
        });
    }
}
