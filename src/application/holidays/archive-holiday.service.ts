/**
 * Caso de uso: arquivar um feriado da empresa.
 *
 * @module archive-holiday.service
 * @author presencia.com.br
 */
import { commitHolidayChange } from '@/application/holidays/commit-holiday-change.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import type { CompanyHoliday } from '@/domain/holidays/company-holiday.js';
import { holidayNotFound } from '@/domain/holidays/holiday.errors.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { Inject, Injectable } from '@nestjs/common';

/** Arquiva o feriado e audita; arquivar de novo não muda nada. */
@Injectable()
export class ArchiveHolidayService {
    constructor(
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    /**
     * Arquiva o feriado.
     *
     * @throws DomainError `NOT_FOUND` se a empresa não tem o feriado
     */
    async execute(workspaceId: string, actorId: string, id: string): Promise<CompanyHoliday> {
        const before = await this.unitOfWork.run(({ holidays }) =>
            holidays.findById(workspaceId, id),
        );
        if (!before) throw holidayNotFound();
        if (before.archivedAt) return before;
        const after = { ...before, archivedAt: this.clock.now() };
        await commitHolidayChange(this.unitOfWork, workspaceId, actorId, before, after);
        return after;
    }
}
