/**
 * Conversão entre a linha `deadline_rules` do Prisma e a regra de prazo do domínio.
 *
 * @module deadline-rule.prisma.mapper
 * @author presencia.com.br
 */
import { deadlineRuleValueSchema } from '@/domain/deadline-rules/deadline-rule-value.js';
import type { DeadlineRule } from '@/domain/deadline-rules/deadline-rule.js';
import type { DeadlineRule as DeadlineRuleRow } from '@prisma/client';

/** Converte a linha do banco na regra de prazo; o padrão em JSON passa pelo esquema do valor. */
export function toDomain(row: DeadlineRuleRow): DeadlineRule {
    return {
        id: row.id,
        name: row.name,
        event: row.event,
        offset: row.offset,
        unit: row.unit,
        role: row.role,
        active: row.active,
        version: row.version,
        archivedAt: row.archivedAt,
        createdAt: row.createdAt,
        defaultValue: deadlineRuleValueSchema.parse(row.defaultValue),
    };
}

/** Converte o registro do domínio nos dados de inserção. */
export function toPersistence(workspaceId: string, value: DeadlineRule) {
    return {
        workspaceId,
        id: value.id,
        event: value.event,
        name: value.name,
        offset: value.offset,
        unit: value.unit,
        role: value.role,
        active: value.active,
        version: value.version,
        archivedAt: value.archivedAt,
        createdAt: value.createdAt,
        defaultValue: value.defaultValue,
    };
}
