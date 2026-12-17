/**
 * Repositório dos feriados da empresa sobre o Prisma.
 *
 * @module holiday.prisma.repository
 * @author presencia.com.br
 */
import { lockRow } from './row-lock.js';
import { assertUpdatedInWorkspace } from './workspace-ownership.js';

import type { LocalDate } from '@/domain/calendar/sao-paulo-time.js';
import type { CompanyHoliday, HolidayChanges } from '@/domain/holidays/company-holiday.js';
import { dateTaken } from '@/domain/holidays/holiday.errors.js';
import type { IHolidayRepository } from '@/domain/repositories/holiday.repository.interface.js';
import {
    toDateColumn,
    toDomain,
    toPersistence,
} from '@/infrastructure/persistence/holiday.prisma.mapper.js';
import { isUniqueViolation } from '@/infrastructure/persistence/unique-violation.js';
import type { Prisma } from '@prisma/client';

const ACTIVE_DATE_KEY = 'holidays_workspace_id_date_key';

/** Gravação concorrente na mesma data (índice único dos ativos) vira `CONFLICT`. */
function concurrentDate(error: unknown): unknown {
    if (isUniqueViolation(error, ACTIVE_DATE_KEY)) {
        return dateTaken();
    }
    return error;
}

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

    async lock(workspaceId: string, id: string): Promise<CompanyHoliday | null> {
        await lockRow(this.db, 'holidays', workspaceId, id);
        return this.findById(workspaceId, id);
    }

    async findByDate(workspaceId: string, date: LocalDate): Promise<CompanyHoliday | null> {
        const row = await this.db.holiday.findFirst({
            where: { workspaceId, date: toDateColumn(date) },
            orderBy: [{ archivedAt: { sort: 'desc', nulls: 'first' } }],
        });
        return row ? toDomain(row) : null;
    }

    async insert(workspaceId: string, holiday: CompanyHoliday): Promise<void> {
        try {
            await this.db.holiday.create({
                data: toPersistence(workspaceId, holiday),
            });
        } catch (error) {
            throw concurrentDate(error);
        }
    }

    async update(workspaceId: string, id: string, changes: HolidayChanges): Promise<void> {
        let count: number;
        try {
            ({ count } = await this.db.holiday.updateMany({
                where: { id, workspaceId },
                data: changes,
            }));
        } catch (error) {
            throw concurrentDate(error);
        }
        assertUpdatedInWorkspace(count, 'O feriado');
    }
}
