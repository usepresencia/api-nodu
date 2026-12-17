/**
 * Conversão entre a linha `config_versions` do Prisma e a versão do domínio.
 *
 * @module version.prisma.mapper
 * @author presencia.com.br
 */
import type { VersionRecord } from '@/domain/versions/version.js';
import { Prisma, type SettingVersion } from '@prisma/client';

/** Converte a linha do banco na versão do domínio. */
export function toDomain(row: SettingVersion): VersionRecord {
    return {
        version: row.version,
        value: row.value,
        restoredFrom: row.restoredFrom,
        createdBy: row.createdBy,
        createdAt: row.createdAt,
    };
}

/** Converte a versão do domínio nos dados de gravação do Prisma (`value` nulo vira JSON nulo do banco). */
export function toPersistence(
    workspaceId: string,
    subject: string,
    record: VersionRecord,
): Prisma.SettingVersionUncheckedCreateInput {
    return {
        workspaceId,
        subject,
        version: record.version,
        value: record.value === null ? Prisma.DbNull : record.value,
        restoredFrom: record.restoredFrom,
        createdBy: record.createdBy,
        createdAt: record.createdAt,
    };
}
