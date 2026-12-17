/**
 * Contrato de persistência dos feriados da empresa. Todo método recebe a empresa (`workspaceId`)
 * como primeiro argumento e só enxerga os feriados dela.
 *
 * @module holiday.repository.interface
 * @author presencia.com.br
 */
import type { LocalDate } from '@/domain/calendar/sao-paulo-time.js';
import type { CompanyHoliday, HolidayChanges } from '@/domain/holidays/company-holiday.js';

/** Token de injeção do `IHolidayRepository`. */
export const HOLIDAY_REPOSITORY = Symbol('IHolidayRepository');

/** Persistência dos feriados da empresa; uma data tem no máximo um feriado ativo. */
export interface IHolidayRepository {
    /** Feriados da empresa entre `from` e `to` (inclusive), arquivados ou não, em ordem de data. */
    list(
        workspaceId: string,
        filter: { from: LocalDate; to: LocalDate; archived: boolean },
    ): Promise<CompanyHoliday[]>;
    /** Feriado da empresa pelo id, ou nulo (inclusive se o id é de outra empresa). */
    findById(workspaceId: string, id: string): Promise<CompanyHoliday | null>;
    /** Como `findById`, travando a linha até o fim da transação. */
    lock(workspaceId: string, id: string): Promise<CompanyHoliday | null>;
    /** Feriado da empresa na data, o ativo antes do arquivado, ou nulo. */
    findByDate(workspaceId: string, date: LocalDate): Promise<CompanyHoliday | null>;
    /** Grava um feriado novo; falha se a data já tem um feriado ativo na empresa. */
    insert(workspaceId: string, holiday: CompanyHoliday): Promise<void>;
    /**
     * Grava só os campos informados de um feriado da empresa.
     *
     * @throws Error se o feriado não é da empresa
     */
    update(workspaceId: string, id: string, changes: HolidayChanges): Promise<void>;
}
