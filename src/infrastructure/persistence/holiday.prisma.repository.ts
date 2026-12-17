/**
 * Repositório dos feriados da empresa sobre o Prisma.
 *
 * @module holiday.prisma.repository
 * @author presencia.com.br
 */
import type { LocalDate } from '@/domain/calendar/sao-paulo-time.js';
import type { CompanyHoliday } from '@/domain/holidays/company-holiday.js';
import type { IHolidayRepository } from '@/domain/repositories/holiday.repository.interface.js';
import { toDateColumn, toDomain } from '@/infrastructure/persistence/holiday.prisma.mapper.js';
import type { Prisma } from '@prisma/client';

/** Implementação Prisma do `IHolidayRepository`; recebe o cliente ou o de uma transação. */
export class HolidayPrismaRepository implements IHolidayRepository {
    constructor(private readonly db: Prisma.TransactionClient) {}

    async list(
        workspaceId: string,
        filter: { from: LocalDate; to: LocalDate; archived: boolean },
    ): Promise<CompanyHoliday[]> {
        const rows = await this.db.holiday.findMany({
            where: {
                workspaceId,
                date: { gte: toDateColumn(filter.from), lte: toDateColumn(filter.to) },
                archivedAt: filter.archived ? { not: null } : null,
            },
            orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
        });
        return rows.map(toDomain);
    }

    async findById(workspaceId: string, id: string): Promise<CompanyHoliday | null> {
        const row = await this.db.holiday.findFirst({ where: { id, workspaceId } });
        return row ? toDomain(row) : null;
    }

    async findByDate(workspaceId: string, date: LocalDate): Promise<CompanyHoliday | null> {
        const row = await this.db.holiday.findFirst({
            where: { workspaceId, date: toDateColumn(date) },
            orderBy: [{ archivedAt: { sort: 'desc', nulls: 'first' } }],
        });
        return row ? toDomain(row) : null;
    }

    async insert(workspaceId: string, holiday: CompanyHoliday): Promise<void> {
        await this.db.holiday.create({
            data: {
                id: holiday.id,
                workspaceId,
                date: toDateColumn(holiday.date),
                name: holiday.name,
                archivedAt: holiday.archivedAt,
                createdAt: holiday.createdAt,
            },
        });
    }

    async save(workspaceId: string, holiday: CompanyHoliday): Promise<void> {
        const { count } = await this.db.holiday.updateMany({
            where: { id: holiday.id, workspaceId },
            data: { name: holiday.name, archivedAt: holiday.archivedAt },
        });
        if (count === 0) throw new Error('O feriado não pertence à empresa informada.');
    }
}
