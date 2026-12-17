/**
 * Histórico de versões sobre o Prisma.
 *
 * @module version.prisma.repository
 * @author presencia.com.br
 */
import type { IVersionRepository } from '@/domain/repositories/version.repository.interface.js';
import type { VersionRecord } from '@/domain/versions/version.js';
import { toDomain, toPersistence } from '@/infrastructure/persistence/version.prisma.mapper.js';
import type { Prisma } from '@prisma/client';

/** Implementação Prisma do `IVersionRepository`; só insere e lê. */
export class VersionPrismaRepository implements IVersionRepository {
    constructor(private readonly db: Prisma.TransactionClient) {}

    async latest(workspaceId: string, subject: string): Promise<number> {
        const row = await this.db.settingVersion.findFirst({
            where: { workspaceId, subject },
            orderBy: { version: 'desc' },
            select: { version: true },
        });
        return row?.version ?? 0;
    }

    async append(workspaceId: string, subject: string, record: VersionRecord): Promise<void> {
        await this.db.settingVersion.create({
            data: toPersistence(workspaceId, subject, record),
        });
    }

    async list(workspaceId: string, subject: string): Promise<VersionRecord[]> {
        const rows = await this.db.settingVersion.findMany({
            where: { workspaceId, subject },
            orderBy: { version: 'desc' },
        });
        return rows.map(toDomain);
    }
}
