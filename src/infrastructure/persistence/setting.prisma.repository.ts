/**
 * Repositório das chaves de configuração sobre o Prisma.
 *
 * @module setting.prisma.repository
 * @author presencia.com.br
 */
import type {
    ISettingRepository,
    SettingRow,
} from '@/domain/repositories/setting.repository.interface.js';
import type { SettingKey } from '@/domain/settings/setting-key.js';
import { toDomain, toPersistence } from '@/infrastructure/persistence/setting.prisma.mapper.js';
import type { Prisma } from '@prisma/client';

/** Implementação Prisma do `ISettingRepository`; recebe o cliente ou o de uma transação. */
export class SettingPrismaRepository implements ISettingRepository {
    constructor(private readonly db: Prisma.TransactionClient) {}

    async find(workspaceId: string, key: SettingKey): Promise<SettingRow | null> {
        const row = await this.db.setting.findUnique({
            where: { workspaceId_key: { workspaceId, key } },
        });
        return row ? toDomain(row) : null;
    }

    async upsert(workspaceId: string, row: SettingRow): Promise<void> {
        const data = toPersistence(workspaceId, row);
        await this.db.setting.upsert({
            where: { workspaceId_key: { workspaceId, key: row.key } },
            create: data,
            update: data,
        });
    }

    async delete(workspaceId: string, key: SettingKey): Promise<void> {
        await this.db.setting.deleteMany({ where: { workspaceId, key } });
    }
}
