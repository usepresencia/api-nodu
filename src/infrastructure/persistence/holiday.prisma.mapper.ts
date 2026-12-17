/**
 * Conversão entre a linha `holidays` do Prisma e o feriado da empresa.
 *
 * @module holiday.prisma.mapper
 * @author presencia.com.br
 */
import type { LocalDate } from '@/domain/calendar/sao-paulo-time.js';
import type { CompanyHoliday } from '@/domain/holidays/company-holiday.js';
import type { Holiday as HolidayRow } from '@prisma/client';

/** Data local para a coluna `date` (o Prisma a representa à meia-noite UTC). */
export const toDateColumn = (date: LocalDate): Date => new Date(`${date}T00:00:00.000Z`);

/** Converte a linha do banco no feriado da empresa. */
export function toDomain(row: HolidayRow): CompanyHoliday {
    return {
        id: row.id,
        date: row.date.toISOString().slice(0, 10),
        name: row.name,
        archivedAt: row.archivedAt,
        createdAt: row.createdAt,
    };
}

/** Converte o registro do domínio nos dados de inserção. */
export function toPersistence(workspaceId: string, value: CompanyHoliday) {
    return {
        workspaceId,
        id: value.id,
        name: value.name,
        archivedAt: value.archivedAt,
        createdAt: value.createdAt,
        date: toDateColumn(value.date),
    };
}
