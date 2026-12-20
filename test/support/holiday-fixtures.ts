/**
 * Feriados da empresa e unidade de trabalho em memória para os testes dos casos de uso de feriados.
 *
 * @module holiday-fixtures
 * @author presencia.com.br
 */
import type { CompanyHoliday } from '@/domain/holidays/company-holiday.js';
import { InMemoryHolidayRepository } from '@test/support/in-memory-holiday.repository.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';

/** Feriado em 24/12/2026 com o id e o arquivamento informados. */
export const holidayRow = (id: string, archivedAt: Date | null): CompanyHoliday => ({
    id,
    date: '2026-12-24',
    name: 'Véspera',
    archivedAt,
    createdAt: new Date(0),
});

/** Repositório de feriados e unidade de trabalho que o entrega. */
export function holidayUnitOfWork() {
    const holidays = new InMemoryHolidayRepository();
    const unitOfWork = new InMemoryUnitOfWork(
        new InMemoryProfileRepository(),
        undefined,
        undefined,
        { holidays },
    );
    return { holidays, unitOfWork };
}
