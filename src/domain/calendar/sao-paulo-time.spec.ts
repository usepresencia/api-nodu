/**
 * Testes do calendário de negócio.
 *
 * @module sao-paulo-time.spec
 * @author presencia.com.br
 */
import {
    addCalendarDays,
    fromSaoPaulo,
    toSaoPaulo,
    weekday,
} from '@/domain/calendar/sao-paulo-time.js';
import { describe, expect, it } from 'vitest';

describe('fuso do processo nos testes', () => {
    it('é UTC, diferente de São Paulo', () => {
        expect(new Date('2026-12-17T12:00:00Z').getTimezoneOffset()).toBe(0);
    });
});

describe('toSaoPaulo', () => {
    it('converte um instante UTC para a data e os minutos locais', () => {
        expect(toSaoPaulo(new Date('2026-03-10T02:30:00Z'))).toEqual({
            date: '2026-03-09',
            minutes: 23 * 60 + 30,
        });
    });

    it('vira o dia às 03:00Z: 02:59Z ainda é o dia anterior', () => {
        expect(toSaoPaulo(new Date('2026-03-10T03:00:00Z'))).toEqual({
            date: '2026-03-10',
            minutes: 0,
        });
        expect(toSaoPaulo(new Date('2026-03-10T02:59:00Z'))).toEqual({
            date: '2026-03-09',
            minutes: 23 * 60 + 59,
        });
    });
});

describe('fromSaoPaulo', () => {
    it('devolve o instante da data e hora locais', () => {
        expect(fromSaoPaulo({ date: '2026-03-09', minutes: 1410 })).toEqual(
            new Date('2026-03-10T02:30:00Z'),
        );
    });

    it('usa o deslocamento do fuso naquele momento, sem supor -03:00 fixo', () => {
        const summer = { date: '2018-01-15', minutes: 600 };
        expect(toSaoPaulo(fromSaoPaulo(summer))).toEqual(summer);
        expect(fromSaoPaulo(summer)).toEqual(new Date('2018-01-15T12:00:00Z'));
    });

    it('acerta a hora logo depois do início do horário de verão', () => {
        expect(fromSaoPaulo({ date: '2018-11-04', minutes: 90 })).toEqual(
            new Date('2018-11-04T03:30:00Z'),
        );
    });

    it('devolve meia-noite local às 03:00Z', () => {
        expect(fromSaoPaulo({ date: '2026-03-10', minutes: 0 })).toEqual(
            new Date('2026-03-10T03:00:00Z'),
        );
    });
});

describe('addCalendarDays', () => {
    it('atravessa a virada do ano', () => {
        expect(addCalendarDays('2026-12-31', 1)).toBe('2027-01-01');
    });

    it('subtrai dias', () => {
        expect(addCalendarDays('2027-03-01', -1)).toBe('2027-02-28');
    });
});

describe('weekday', () => {
    it('devolve 4 para uma quinta-feira', () => {
        expect(weekday('2026-12-17')).toBe(4);
    });

    it('devolve 0 para um domingo', () => {
        expect(weekday('2026-04-05')).toBe(0);
    });
});
