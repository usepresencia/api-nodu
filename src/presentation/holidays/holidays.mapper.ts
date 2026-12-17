/**
 * Conversão do feriado para a resposta da API.
 *
 * @module holidays.mapper
 * @author presencia.com.br
 */
import type { HolidayEntry } from '@/application/holidays/list-holidays.service.js';
import type { CompanyHoliday } from '@/domain/holidays/company-holiday.js';

/** Feriado como a API devolve. */
export type HolidayResponse = {
    id: string | null;
    date: string;
    name: string;
    national: boolean;
    archivedAt: string | null;
};

/** Resposta do feriado, com o arquivamento em texto ISO. */
export function toHolidayResponse(holiday: HolidayEntry): HolidayResponse {
    return {
        id: holiday.id,
        date: holiday.date,
        name: holiday.name,
        national: holiday.national,
        archivedAt: holiday.archivedAt?.toISOString() ?? null,
    };
}

/** Resposta do feriado da empresa, como sai das escritas. */
export const toCompanyHolidayResponse = (holiday: CompanyHoliday): HolidayResponse =>
    toHolidayResponse({ ...holiday, national: false });
