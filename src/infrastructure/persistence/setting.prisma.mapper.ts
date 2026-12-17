/**
 * Conversão entre a linha `config` do Prisma e o valor gravado de uma chave.
 *
 * @module setting.prisma.mapper
 * @author presencia.com.br
 */
import type { SettingRow } from '@/domain/repositories/setting.repository.interface.js';
import type { SettingKey } from '@/domain/settings/setting-key.js';
import { Prisma, type Setting } from '@prisma/client';

/** Converte a linha do banco no valor gravado da chave. */
export function toDomain(row: Setting): SettingRow {
    return {
        key: row.key as SettingKey,
        value: row.value,
        version: row.version,
        updatedAt: row.updatedAt,
        updatedBy: row.updatedBy,
    };
}

/** Converte o valor gravado nos dados de gravação do Prisma (`value` nulo vira nulo do banco). */
export function toPersistence(
    workspaceId: string,
    row: SettingRow,
): Prisma.SettingUncheckedCreateInput {
    return {
        workspaceId,
        key: row.key,
        value: row.value === null ? Prisma.DbNull : row.value,
        version: row.version,
        updatedAt: row.updatedAt,
        updatedBy: row.updatedBy,
    };
}
