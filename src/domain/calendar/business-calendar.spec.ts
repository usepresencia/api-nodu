/**
 * Testes do calendário de negócio.
 *
 * @module business-calendar.spec
 * @author presencia.com.br
 */
import { BusinessCalendar } from '@/domain/calendar/business-calendar.js';
import { toSaoPaulo } from '@/domain/calendar/sao-paulo-time.js';
import { describe, expect, it } from 'vitest';

const hours = { start: '08:00', end: '18:00' };
const calendar = (holidays: string[] = [], range = hours) => new BusinessCalendar(holidays, range);

const br = (iso: string) => new Date(`${iso}-03:00`);
const show = (instant: Date) => {
    const { date, minutes } = toSaoPaulo(instant);
    const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
    const mm = String(minutes % 60).padStart(2, '0');
    return `${date} ${hh}:${mm}`;
};

describe('isBusinessDay', () => {
    it('sábado e domingo não são úteis; feriado informado também não', () => {
        expect(calendar().isBusinessDay('2026-11-14')).toBe(false);
        expect(calendar().isBusinessDay('2026-11-15')).toBe(false);
        expect(calendar().isBusinessDay('2026-11-16')).toBe(true);
        expect(calendar(['2026-11-16']).isBusinessDay('2026-11-16')).toBe(false);
    });
});

describe('constructor', () => {
    it('recusa expediente com início igual ou posterior ao fim', () => {
        expect(() => calendar([], { start: '18:00', end: '08:00' })).toThrow(RangeError);
        expect(() => calendar([], { start: '08:00', end: '08:00' })).toThrow(RangeError);
    });

    it('recusa horário fora do formato HH:MM', () => {
        expect(() => calendar([], { start: '8h', end: '18:00' })).toThrow(RangeError);
        expect(() => calendar([], { start: '08:00', end: '24:00' })).toThrow(RangeError);
    });
});

describe('today', () => {
    it('devolve a data local de São Paulo do instante', () => {
        expect(calendar().today(new Date('2026-12-18T02:00:00Z'))).toBe('2026-12-17');
    });
});

describe('mondayOfWeek', () => {
    it('devolve a segunda-feira da semana, tratando domingo como fim da semana', () => {
        expect(calendar().mondayOfWeek('2026-12-20')).toBe('2026-12-14');
        expect(calendar().mondayOfWeek('2026-12-14')).toBe('2026-12-14');
        expect(calendar().mondayOfWeek('2026-12-17')).toBe('2026-12-14');
    });
});

describe('nextBusinessDay', () => {
    it('mantém o instante quando já é dia útil', () => {
        const instant = br('2026-12-17T10:00:00');
        expect(calendar().nextBusinessDay(instant)).toEqual(instant);
    });

    it('pula o fim de semana mantendo o horário', () => {
        expect(show(calendar().nextBusinessDay(br('2026-12-19T11:00:00')))).toBe(
            '2026-12-21 11:00',
        );
    });

    it('pula o feriado mantendo o horário', () => {
        expect(show(calendar(['2026-12-17']).nextBusinessDay(br('2026-12-17T11:00:00')))).toBe(
            '2026-12-18 11:00',
        );
    });
});

describe('addBusinessDays', () => {
    it('10 dias úteis a partir de uma sexta = sexta da semana seguinte à próxima', () => {
        expect(show(calendar().addBusinessDays(br('2026-11-13T09:00:00'), 10))).toBe(
            '2026-11-27 09:00',
        );
    });

    it('10 dias úteis com o feriado de 20/11 no meio = 30/11', () => {
        expect(show(calendar(['2026-11-20']).addBusinessDays(br('2026-11-13T12:00:00'), 10))).toBe(
            '2026-11-30 12:00',
        );
    });

    it('zero dias num sábado leva à segunda seguinte no mesmo horário', () => {
        expect(show(calendar().addBusinessDays(br('2026-12-19T14:30:00'), 0))).toBe(
            '2026-12-21 14:30',
        );
    });

    it('feriado da empresa pula como nacional', () => {
        expect(show(calendar(['2026-12-24']).addBusinessDays(br('2026-12-23T10:00:00'), 1))).toBe(
            '2026-12-25 10:00',
        );
    });
});

describe('addBusinessHours', () => {
    it('sexta 17h + 2 h úteis = segunda 9h', () => {
        expect(show(calendar().addBusinessHours(br('2026-12-18T17:00:00'), 2))).toBe(
            '2026-12-21 09:00',
        );
    });

    it('sexta 15h + 24 h úteis = segunda 15h', () => {
        expect(show(calendar().addBusinessHours(br('2026-12-18T15:00:00'), 24))).toBe(
            '2026-12-21 15:00',
        );
    });

    it('2 h úteis dentro do expediente não pula o dia', () => {
        expect(show(calendar().addBusinessHours(br('2026-12-17T10:00:00'), 2))).toBe(
            '2026-12-17 12:00',
        );
    });

    it('terminar exatamente no fechamento fica no mesmo dia', () => {
        expect(show(calendar().addBusinessHours(br('2026-12-17T16:00:00'), 2))).toBe(
            '2026-12-17 18:00',
        );
    });

    it('pedido fora do expediente começa na abertura seguinte', () => {
        expect(show(calendar().addBusinessHours(br('2026-12-19T11:00:00'), 2))).toBe(
            '2026-12-21 10:00',
        );
    });

    it('pedido antes da abertura começa na abertura do mesmo dia', () => {
        expect(show(calendar().addBusinessHours(br('2026-12-17T06:00:00'), 2))).toBe(
            '2026-12-17 10:00',
        );
    });

    it('feriado na segunda empurra para terça', () => {
        expect(show(calendar(['2026-12-21']).addBusinessHours(br('2026-12-18T17:00:00'), 2))).toBe(
            '2026-12-22 09:00',
        );
    });

    it('respeita o expediente configurado: quinta 16h + 2 h úteis = sexta 10h', () => {
        const nineToFive = calendar([], { start: '09:00', end: '17:00' });
        expect(show(nineToFive.addBusinessHours(br('2026-12-17T16:00:00'), 2))).toBe(
            '2026-12-18 10:00',
        );
    });
});

describe('businessDaysBetween', () => {
    it('conta dias úteis em (from, to]', () => {
        expect(calendar().businessDaysBetween('2026-11-13', '2026-11-20')).toBe(5);
    });

    it('desconta feriados e devolve zero quando to não é posterior a from', () => {
        expect(calendar(['2026-11-16']).businessDaysBetween('2026-11-13', '2026-11-20')).toBe(4);
        expect(calendar().businessDaysBetween('2026-11-20', '2026-11-13')).toBe(0);
    });
});
