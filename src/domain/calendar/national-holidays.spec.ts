/**
 * Testes do calendário de negócio.
 *
 * @module national-holidays.spec
 * @author presencia.com.br
 */
import { easterSunday, nationalHolidays } from '@/domain/calendar/national-holidays.js';
import { describe, expect, it } from 'vitest';

const seed = (year: number, easterRelated: [string, string]) => [
    { date: `${year}-01-01`, name: 'Confraternização Universal' },
    { date: easterRelated[0], name: 'Sexta-feira Santa' },
    { date: `${year}-04-21`, name: 'Tiradentes' },
    { date: `${year}-05-01`, name: 'Dia do Trabalho' },
    { date: easterRelated[1], name: 'Corpus Christi' },
    { date: `${year}-09-07`, name: 'Independência' },
    { date: `${year}-10-12`, name: 'Nossa Senhora Aparecida' },
    { date: `${year}-11-02`, name: 'Finados' },
    { date: `${year}-11-15`, name: 'Proclamação da República' },
    { date: `${year}-11-20`, name: 'Consciência Negra' },
    { date: `${year}-12-25`, name: 'Natal' },
];

describe('easterSunday', () => {
    it.each([
        [2026, '2026-04-05'],
        [2027, '2027-03-28'],
        [2028, '2028-04-16'],
        [2029, '2029-04-01'],
        [2030, '2030-04-21'],
    ])('calcula a Páscoa de %i', (year, expected) => {
        expect(easterSunday(year)).toBe(expected);
    });
});

describe('nationalHolidays', () => {
    it('reproduz a semente do legado em 2026', () => {
        expect(nationalHolidays(2026)).toEqual(seed(2026, ['2026-04-03', '2026-06-04']));
    });

    it('reproduz a semente do legado em 2027', () => {
        expect(nationalHolidays(2027)).toEqual(seed(2027, ['2027-03-26', '2027-05-27']));
    });

    it('calcula os feriados móveis de 2028 e não inclui Carnaval', () => {
        const holidays = nationalHolidays(2028);
        expect(holidays).toContainEqual({ date: '2028-04-14', name: 'Sexta-feira Santa' });
        expect(holidays).toContainEqual({ date: '2028-06-15', name: 'Corpus Christi' });
        expect(holidays.some(holiday => holiday.name.includes('Carnaval'))).toBe(false);
    });
});
