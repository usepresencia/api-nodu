/**
 * Caso de uso: desarquivar um feriado da empresa.
 *
 * @module unarchive-holiday.service
 * @author presencia.com.br
 */
import { changeHoliday } from '@/application/holidays/commit-holiday-change.js';
import type { CompanyHoliday } from '@/domain/holidays/company-holiday.js';
import { dateTaken } from '@/domain/holidays/holiday.errors.js';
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
    execute(workspaceId: string, actorId: string, id: string): Promise<CompanyHoliday> {
        return changeHoliday(
            this.unitOfWork,
            workspaceId,
            actorId,
            id,
            async (before, holidays) => {
                if (!before.archivedAt) return null;
                const onDate = await holidays.findByDate(workspaceId, before.date);
                if (onDate && onDate.archivedAt === null) throw dateTaken();
                return { archivedAt: null };
            },
        );
    }
}
