/**
 * Calendário de dias e horas úteis de São Paulo: expediente, feriados e próximo dia útil.
 *
 * @module business-calendar
 * @author presencia.com.br
 */
import {
    addCalendarDays,
    fromSaoPaulo,
    toSaoPaulo,
    weekday,
    type LocalDate,
} from '@/domain/calendar/sao-paulo-time.js';

/** Expediente em `HH:MM`. */
export type BusinessHours = { start: string; end: string };

const HOURS_PER_DAY = 24;

/** Formato de hora do expediente. */
export const TIME_OF_DAY = /^([01]\d|2[0-3]):([0-5]\d)$/;

const toMinutes = (time: string): number => {
    const match = TIME_OF_DAY.exec(time);
    if (!match) throw new RangeError(`Horário inválido: "${time}". Use HH:MM.`);
    return Number(match[1]) * 60 + Number(match[2]);
};

/**
 * Calendário de dias e horas úteis: segunda a sexta, sem feriados, no fuso de São Paulo.
 *
 * @author presencia.com.br
 */
export class BusinessCalendar {
    private readonly holidays: ReadonlySet<LocalDate>;
    private readonly openMinutes: number;
    private readonly closeMinutes: number;

    constructor(holidays: Iterable<LocalDate>, hours: BusinessHours) {
        this.holidays = new Set(holidays);
        this.openMinutes = toMinutes(hours.start);
        this.closeMinutes = toMinutes(hours.end);
        if (this.openMinutes >= this.closeMinutes) {
            throw new RangeError('O início do expediente deve ser anterior ao fim');
        }
    }

    /** Data local de São Paulo do instante informado. */
    today(now: Date): LocalDate {
        return toSaoPaulo(now).date;
    }

    /** Indica se a data é de segunda a sexta e não é feriado. */
    isBusinessDay(date: LocalDate): boolean {
        const day = weekday(date);
        return day !== 0 && day !== 6 && !this.holidays.has(date);
    }

    /** Próximo instante em dia útil, no mesmo horário; devolve o próprio instante se já for dia útil. */
    nextBusinessDay(instant: Date): Date {
        const local = toSaoPaulo(instant);
        const date = this.firstBusinessDayFrom(local.date);
        return date === local.date ? instant : fromSaoPaulo({ date, minutes: local.minutes });
    }

    /** Soma dias úteis mantendo o horário; com zero dias, avança até o próximo dia útil. */
    addBusinessDays(instant: Date, days: number): Date {
        const local = toSaoPaulo(instant);
        let date = local.date;
        let remaining = days;
        while (remaining > 0) {
            date = addCalendarDays(date, 1);
            if (this.isBusinessDay(date)) remaining -= 1;
        }
        return fromSaoPaulo({
            date: this.firstBusinessDayFrom(date),
            minutes: local.minutes,
        });
    }

    /** Soma horas úteis dentro do expediente; a cada 24 horas conta um dia útil no mesmo horário. */
    addBusinessHours(instant: Date, hours: number): Date {
        if (hours >= HOURS_PER_DAY) {
            return this.addBusinessDays(instant, Math.round(hours / HOURS_PER_DAY));
        }

        const local = toSaoPaulo(instant);
        let date = local.date;
        let minutes = local.minutes;

        if (!this.isBusinessDay(date)) {
            date = this.firstBusinessDayFrom(date);
            minutes = this.openMinutes;
        } else if (minutes >= this.closeMinutes) {
            date = this.nextOpening(date);
            minutes = this.openMinutes;
        } else if (minutes < this.openMinutes) {
            minutes = this.openMinutes;
        }

        let remaining = hours * 60;
        while (remaining > this.closeMinutes - minutes) {
            remaining -= this.closeMinutes - minutes;
            date = this.nextOpening(date);
            minutes = this.openMinutes;
        }
        return fromSaoPaulo({ date, minutes: minutes + remaining });
    }

    /** Dias úteis no intervalo (from, to]; zero quando `to` não é posterior a `from`. */
    businessDaysBetween(from: LocalDate, to: LocalDate): number {
        let count = 0;
        for (let date = addCalendarDays(from, 1); date <= to; date = addCalendarDays(date, 1)) {
            if (this.isBusinessDay(date)) count += 1;
        }
        return count;
    }

    /** Segunda-feira da semana da data (o domingo pertence à semana que termina nele). */
    mondayOfWeek(date: LocalDate): LocalDate {
        return addCalendarDays(date, -((weekday(date) + 6) % 7));
    }

    private firstBusinessDayFrom(date: LocalDate): LocalDate {
        let current = date;
        while (!this.isBusinessDay(current)) current = addCalendarDays(current, 1);
        return current;
    }

    private nextOpening(date: LocalDate): LocalDate {
        return this.firstBusinessDayFrom(addCalendarDays(date, 1));
    }
}
