/**
 * Registro de acessos sobre o Prisma.
 *
 * @module access-log.prisma.repository
 * @author presencia.com.br
 */
import { toDomain, toPersistence } from './access-log.prisma.mapper.js';
import { tryAdvisoryXactLock } from './advisory-lock.js';

import type {
    AccessEntry,
    AccessRecord,
    IAccessLogRepository,
} from '@/domain/repositories/access-log.repository.interface.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';

/** Chave do lock do registro: só registros idênticos da mesma empresa (mesmo aparelho e prefixo de IP) disputam. */
export const accessLockKey = (workspaceId: string, entry: AccessEntry) =>
    `access_log:${workspaceId}:${entry.kind}:${entry.who}:${entry.profileId ?? ''}:${entry.device}:${entry.ipPrefix ?? ''}`;

/** Implementação Prisma do `IAccessLogRepository`; só insere e lê. */
export class AccessLogPrismaRepository implements IAccessLogRepository {
    constructor(private readonly prisma: PrismaService) {}

    /**
     * Consulta e grava numa transação com `pg_try_advisory_xact_lock` por registro idêntico (RN-036,
     * sem mudar o esquema). Se o lock já está com outro login igual, ele está gravando agora: este é
     * pulado, sem esperar (não há fila de locks que estoure o tempo da transação sob rajada).
     */
    recordUnlessRecent(workspaceId: string, entry: AccessEntry, since: Date): Promise<boolean> {
        return this.prisma.$transaction(async tx => {
            const locked = await tryAdvisoryXactLock(tx, accessLockKey(workspaceId, entry));
            if (!locked) return false;
            const recent = await tx.accessLog.findFirst({
                where: {
                    workspaceId,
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
            await tx.accessLog.create({ data: toPersistence(workspaceId, entry) });
            return true;
        });
    }

    async latest(workspaceId: string, limit: number): Promise<AccessRecord[]> {
        const rows = await this.prisma.accessLog.findMany({
            where: { workspaceId },
            orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
            take: limit,
        });
        return rows.map(toDomain);
    }
}
