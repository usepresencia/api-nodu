/**
 * Conversões entre instantes e data/hora local de São Paulo, e aritmética de datas do calendário.
 *
 * @module sao-paulo-time
 * @author presencia.com.br
 */

/** Data local no formato `YYYY-MM-DD`. */
export type LocalDate = string;

/** Data local de São Paulo com o horário em minutos desde 00:00. */
export type LocalDateTime = { date: LocalDate; minutes: number };

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
});

const utcMs = (date: LocalDate): number => {
    const [year, month, day] = date.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
};

const localAsUtcMs = (local: LocalDateTime): number =>
    utcMs(local.date) + local.minutes * MINUTE_MS;

/** Data e minutos do dia em São Paulo para o instante informado. */
export function toSaoPaulo(instant: Date): LocalDateTime {
    const parts = Object.fromEntries(
        formatter.formatToParts(instant).map(part => [part.type, part.value]),
    );
    return {
        date: `${parts.year}-${parts.month}-${parts.day}`,
        minutes: Number(parts.hour) * 60 + Number(parts.minute),
    };
}

const offsetAt = (instant: Date): number => localAsUtcMs(toSaoPaulo(instant)) - instant.getTime();

/** Instante correspondente à data e hora locais de São Paulo, usando o deslocamento do fuso naquele momento. */
export function fromSaoPaulo(local: LocalDateTime): Date {
    const wanted = localAsUtcMs(local);
    const first = new Date(wanted - offsetAt(new Date(wanted)));
    return new Date(wanted - offsetAt(first));
}

/** Soma (ou subtrai) dias corridos a uma data local. */
export function addCalendarDays(date: LocalDate, days: number): LocalDate {
    return new Date(utcMs(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Dia da semana da data local, com 0 para domingo. */
export function weekday(date: LocalDate): number {
    return new Date(utcMs(date)).getUTCDay();
}
