/**
 * Caso de uso: listar os feriados de um ano, nacionais e da empresa.
 *
 * @module list-holidays.service
 * @author presencia.com.br
 */
import { nationalHolidays } from '@/domain/calendar/national-holidays.js';
import type { CompanyHoliday } from '@/domain/holidays/company-holiday.js';
import {
    HOLIDAY_REPOSITORY,
    type IHolidayRepository,
} from '@/domain/repositories/holiday.repository.interface.js';
import { Inject, Injectable } from '@nestjs/common';

/** Feriado da lista: o nacional não tem id nem arquivamento. */
export type HolidayEntry =
    | (CompanyHoliday & { national: false })
    | { id: null; date: string; name: string; national: true; archivedAt: null };

/** Lista os feriados do ano em ordem de data. */
@Injectable()
export class ListHolidaysService {
    constructor(@Inject(HOLIDAY_REPOSITORY) private readonly holidays: IHolidayRepository) {}

    /** Ativos: nacionais e da empresa. Arquivados: só os da empresa. */
    async execute(
        workspaceId: string,
        query: { year: number; archived: boolean },
    ): Promise<HolidayEntry[]> {
        const own = await this.holidays.list(workspaceId, {
            from: `${query.year}-01-01`,
            to: `${query.year}-12-31`,
            archived: query.archived,
        });
        const company = own.map((holiday): HolidayEntry => ({ ...holiday, national: false }));
        const national = query.archived
            ? []
            : nationalHolidays(query.year).map((holiday): HolidayEntry => ({
                  ...holiday,
                  id: null,
                  national: true,
                  archivedAt: null,
              }));
        return [...national, ...company].sort((a, b) => a.date.localeCompare(b.date));
    }
}
