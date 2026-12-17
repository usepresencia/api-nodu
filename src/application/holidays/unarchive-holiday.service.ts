/**
 * Caso de uso: desarquivar um feriado da empresa.
 *
 * @module unarchive-holiday.service
 * @author presencia.com.br
 */
import { commitHolidayChange } from '@/application/holidays/commit-holiday-change.js';
import type { CompanyHoliday } from '@/domain/holidays/company-holiday.js';
import { dateTaken, holidayNotFound } from '@/domain/holidays/holiday.errors.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { Inject, Injectable } from '@nestjs/common';

/** Desarquiva o feriado e audita; desarquivar um ativo não muda nada. */
@Injectable()
export class UnarchiveHolidayService {
    constructor(@Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork) {}

    /**
     * Desarquiva o feriado.
     *
     * @throws DomainError `NOT_FOUND` se a empresa não tem o feriado; `CONFLICT` se a data já tem outro ativo
     */
    async execute(workspaceId: string, actorId: string, id: string): Promise<CompanyHoliday> {
        const { before, onDate } = await this.unitOfWork.run(async ({ holidays }) => {
            const found = await holidays.findById(workspaceId, id);
            return {
                before: found,
                onDate: found && (await holidays.findByDate(workspaceId, found.date)),
            };
        });
        if (!before) throw holidayNotFound();
        if (!before.archivedAt) return before;
        if (onDate && onDate.archivedAt === null) throw dateTaken();
        const after = { ...before, archivedAt: null };
        await commitHolidayChange(this.unitOfWork, workspaceId, actorId, before, after);
        return after;
    }
}
