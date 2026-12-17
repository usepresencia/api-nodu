/**
 * Feriados da empresa em memória para os testes unitários.
 *
 * @module in-memory-holiday.repository
 * @author presencia.com.br
 */
import type { LocalDate } from '@/domain/calendar/sao-paulo-time.js';
import type { CompanyHoliday } from '@/domain/holidays/company-holiday.js';
import { dateTaken } from '@/domain/holidays/holiday.errors.js';
import type { IHolidayRepository } from '@/domain/repositories/holiday.repository.interface.js';

/** Feriados por empresa; uma data tem no máximo um feriado ativo. */
export class InMemoryHolidayRepository implements IHolidayRepository {
    private rows: { workspaceId: string; holiday: CompanyHoliday }[] = [];

    list(
        workspaceId: string,
        filter: { from: LocalDate; to: LocalDate; archived: boolean },
    ): Promise<CompanyHoliday[]> {
        return Promise.resolve(
            this.rows
                .filter(
                    ({ workspaceId: ws, holiday }) =>
                        ws === workspaceId &&
                        holiday.date >= filter.from &&
                        holiday.date <= filter.to &&
                        (holiday.archivedAt !== null) === filter.archived,
                )
                .map(({ holiday }) => ({ ...holiday }))
                .sort((a, b) => a.date.localeCompare(b.date)),
        );
    }

    findById(workspaceId: string, id: string): Promise<CompanyHoliday | null> {
        const row = this.rows.find(r => r.workspaceId === workspaceId && r.holiday.id === id);
        return Promise.resolve(row ? { ...row.holiday } : null);
    }

    findByDate(workspaceId: string, date: LocalDate): Promise<CompanyHoliday | null> {
        const same = this.rows.filter(
            r => r.workspaceId === workspaceId && r.holiday.date === date,
        );
        const row = same.find(r => r.holiday.archivedAt === null) ?? same[0];
        return Promise.resolve(row ? { ...row.holiday } : null);
    }

    insert(workspaceId: string, holiday: CompanyHoliday): Promise<void> {
        if (holiday.archivedAt === null && this.activeOn(workspaceId, holiday.date, holiday.id)) {
            return Promise.reject(dateTaken());
        }
        this.rows.push({ workspaceId, holiday: { ...holiday } });
        return Promise.resolve();
    }

    save(workspaceId: string, holiday: CompanyHoliday): Promise<void> {
        const row = this.rows.find(
            r => r.workspaceId === workspaceId && r.holiday.id === holiday.id,
        );
        if (!row) return Promise.reject(new Error('O feriado não pertence à empresa informada.'));
        if (
            holiday.archivedAt === null &&
            this.activeOn(workspaceId, row.holiday.date, holiday.id)
        ) {
            return Promise.reject(dateTaken());
        }
        row.holiday = { ...holiday };
        return Promise.resolve();
    }

    private activeOn(workspaceId: string, date: LocalDate, exceptId: string): boolean {
        return this.rows.some(
            r =>
                r.workspaceId === workspaceId &&
                r.holiday.date === date &&
                r.holiday.archivedAt === null &&
                r.holiday.id !== exceptId,
        );
    }
}
