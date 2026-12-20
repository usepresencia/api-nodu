/**
 * Feriado cadastrado pela empresa (municipal, ponto facultativo), além dos nacionais calculados.
 *
 * @module company-holiday
 * @author presencia.com.br
 */
import type { LocalDate } from '@/domain/calendar/sao-paulo-time.js';

/** Feriado da empresa; arquivado quando `archivedAt` não é nulo. */
export type CompanyHoliday = {
    id: string;
    date: LocalDate;
    name: string;
    archivedAt: Date | null;
    createdAt: Date;
};

/** Campos de um feriado que mudam depois de incluído. */
export type HolidayChanges = Partial<Pick<CompanyHoliday, 'name' | 'archivedAt'>>;
