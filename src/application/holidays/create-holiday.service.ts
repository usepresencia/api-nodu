/**
 * Caso de uso: incluir um feriado da empresa.
 *
 * @module create-holiday.service
 * @author presencia.com.br
 */
import { commitHolidayChange } from '@/application/holidays/commit-holiday-change.js';
import { nationalHolidays } from '@/domain/calendar/national-holidays.js';
import type { LocalDate } from '@/domain/calendar/sao-paulo-time.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import type { CompanyHoliday } from '@/domain/holidays/company-holiday.js';
import { dateTaken, nationalDate } from '@/domain/holidays/holiday.errors.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

/** Inclui o feriado, ou desarquiva o que a empresa já tinha na data, e audita. */
@Injectable()
export class CreateHolidayService {
    constructor(
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    /**
     * Grava o feriado na data.
     *
     * @throws DomainError `CONFLICT` se a data é feriado nacional ou já tem feriado ativo da empresa
     */
    async execute(
        workspaceId: string,
        actorId: string,
        input: { date: LocalDate; name: string },
    ): Promise<CompanyHoliday> {
        const year = Number(input.date.slice(0, 4));
        if (nationalHolidays(year).some(holiday => holiday.date === input.date)) {
            throw nationalDate();
        }
        const existing = await this.unitOfWork.run(({ holidays }) =>
            holidays.findByDate(workspaceId, input.date),
        );
        if (existing && existing.archivedAt === null) throw dateTaken();

        const holiday: CompanyHoliday = existing
            ? { ...existing, name: input.name, archivedAt: null }
            : {
                  id: randomUUID(),
                  date: input.date,
                  name: input.name,
                  archivedAt: null,
                  createdAt: this.clock.now(),
              };
        await commitHolidayChange(this.unitOfWork, workspaceId, actorId, existing, holiday);
        return holiday;
    }
}
