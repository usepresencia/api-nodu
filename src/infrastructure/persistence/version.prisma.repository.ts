/**
 * Histórico de versões sobre o Prisma.
 *
 * @module version.prisma.repository
 * @author presencia.com.br
 */
import type { IVersionRepository } from '@/domain/repositories/version.repository.interface.js';
import { versionConflict } from '@/domain/versions/version.errors.js';
import type { VersionRecord } from '@/domain/versions/version.js';
import { violatedUniqueFields } from '@/infrastructure/persistence/unique-violation.js';
import { toDomain, toPersistence } from '@/infrastructure/persistence/version.prisma.mapper.js';
import { Prisma } from '@prisma/client';

const VERSION_KEY = 'config_versions_workspace_id_subject_version_key';

/** A mesma versão do mesmo assunto gravada duas vezes (outra gravação veio antes) vira `CONFLICT`. */
function concurrentVersion(error: unknown): unknown {
    if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002' &&
        violatedUniqueFields(error.meta).includes(VERSION_KEY)
    ) {
        return versionConflict();
    }
    return error;
}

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
        try {
            await this.db.settingVersion.create({
                data: toPersistence(workspaceId, subject, record),
            });
        } catch (error) {
            throw concurrentVersion(error);
        }
    }

    async list(workspaceId: string, subject: string): Promise<VersionRecord[]> {
        const rows = await this.db.settingVersion.findMany({
            where: { workspaceId, subject },
            orderBy: { version: 'desc' },
        });
        return rows.map(toDomain);
    }

    async find(
        workspaceId: string,
        subject: string,
        version: number,
    ): Promise<VersionRecord | null> {
        const row = await this.db.settingVersion.findFirst({
            where: { workspaceId, subject, version },
        });
        return row ? toDomain(row) : null;
    }
}
