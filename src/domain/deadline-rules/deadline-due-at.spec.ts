/**
 * Testes do vencimento de uma regra de prazo.
 *
 * @module deadline-due-at.spec
 * @author presencia.com.br
 */
import { BusinessCalendar } from '@/domain/calendar/business-calendar.js';
import { deadlineDueAt } from '@/domain/deadline-rules/deadline-due-at.js';

const calendar = new BusinessCalendar(['2026-12-25'], { start: '08:00', end: '18:00' });
const friday1730 = new Date('2026-12-11T20:30:00.000Z');

describe('deadlineDueAt', () => {
    it('horas úteis seguem o expediente: sexta 17h30 mais 1 hora útil vence segunda 08h30', () => {
        expect(deadlineDueAt(calendar, { offset: 1, unit: 'business_hours' }, friday1730)).toEqual(
            new Date('2026-12-14T11:30:00.000Z'),
        );
    });

    it('dias úteis pulam fim de semana e feriado, mantendo o horário', () => {
        const thursday = new Date('2026-12-24T13:00:00.000Z');
        expect(deadlineDueAt(calendar, { offset: 1, unit: 'business_days' }, thursday)).toEqual(
            new Date('2026-12-28T13:00:00.000Z'),
        );
    });

    it('dias corridos contam fim de semana e feriado, mantendo o horário de São Paulo', () => {
        expect(deadlineDueAt(calendar, { offset: 2, unit: 'calendar_days' }, friday1730)).toEqual(
            new Date('2026-12-13T20:30:00.000Z'),
        );
    });
});
