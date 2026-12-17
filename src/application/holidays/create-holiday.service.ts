/**
 * Caso de uso: incluir um feriado da empresa.
 *
 * @module create-holiday.service
 * @author presencia.com.br
 */
import { insertHoliday, updateHoliday } from '@/application/holidays/commit-holiday-change.js';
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
    execute(
        workspaceId: string,
        actorId: string,
        input: { date: LocalDate; name: string },
    ): Promise<CompanyHoliday> {
        const year = Number(input.date.slice(0, 4));
        if (nationalHolidays(year).some(holiday => holiday.date === input.date)) {
            return Promise.reject(nationalDate());
        }
        return this.unitOfWork.run(async repos => {
            const found = await repos.holidays.findByDate(workspaceId, input.date);
            const existing = found && (await repos.holidays.lock(workspaceId, found.id));
            if (existing?.archivedAt === null) throw dateTaken();
            if (existing) {
                const changes = { name: input.name, archivedAt: null };
                return updateHoliday(repos, workspaceId, actorId, existing, changes);
            }
            const holiday: CompanyHoliday = {
                id: randomUUID(),
                date: input.date,
                name: input.name,
                archivedAt: null,
                createdAt: this.clock.now(),
            };
            await insertHoliday(repos, workspaceId, actorId, holiday);
            return holiday;
        });
    }
}
