/**
 * Feriados nacionais brasileiros calculados por ano, sem tabela cadastrada.
 *
 * @module national-holidays
 * @author presencia.com.br
 */
import { addCalendarDays, type LocalDate } from '@/domain/calendar/sao-paulo-time.js';

/** Feriado com a data local e o nome. */
export type Holiday = { date: LocalDate; name: string };

const pad = (value: number): string => String(value).padStart(2, '0');

/** Domingo de Páscoa do ano, pelo algoritmo gregoriano anônimo. */
export function easterSunday(year: number): LocalDate {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return `${year}-${pad(month)}-${pad(day)}`;
}

/** Feriados nacionais do ano em ordem de data: fixos mais Sexta-feira Santa e Corpus Christi. */
export function nationalHolidays(year: number): Holiday[] {
    const easter = easterSunday(year);
    const fixed = (month: string, day: string, name: string): Holiday => ({
        date: `${year}-${month}-${day}`,
        name,
    });
    return [
        fixed('01', '01', 'Confraternização Universal'),
        { date: addCalendarDays(easter, -2), name: 'Sexta-feira Santa' },
        fixed('04', '21', 'Tiradentes'),
        fixed('05', '01', 'Dia do Trabalho'),
        { date: addCalendarDays(easter, 60), name: 'Corpus Christi' },
        fixed('09', '07', 'Independência'),
        fixed('10', '12', 'Nossa Senhora Aparecida'),
        fixed('11', '02', 'Finados'),
        fixed('11', '15', 'Proclamação da República'),
        fixed('11', '20', 'Consciência Negra'),
        fixed('12', '25', 'Natal'),
    ].sort((x, y) => x.date.localeCompare(y.date));
}
