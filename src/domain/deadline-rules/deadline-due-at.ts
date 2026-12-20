/**
 * Vencimento de uma regra de prazo a partir do instante em que o evento acontece.
 *
 * @module deadline-due-at
 * @author presencia.com.br
 */
import type { BusinessCalendar } from '@/domain/calendar/business-calendar.js';
import { addCalendarDays, fromSaoPaulo, toSaoPaulo } from '@/domain/calendar/sao-paulo-time.js';
import type { DeadlineRule } from '@/domain/deadline-rules/deadline-rule.js';

/** Soma o deslocamento da regra ao instante, em horas úteis, dias úteis ou dias corridos de São Paulo. */
export function deadlineDueAt(
    calendar: BusinessCalendar,
    rule: Pick<DeadlineRule, 'offset' | 'unit'>,
    from: Date,
): Date {
    switch (rule.unit) {
        case 'business_hours':
            return calendar.addBusinessHours(from, rule.offset);
        case 'business_days':
            return calendar.addBusinessDays(from, rule.offset);
        case 'calendar_days': {
            const local = toSaoPaulo(from);
            return fromSaoPaulo({
                date: addCalendarDays(local.date, rule.offset),
                minutes: local.minutes,
            });
        }
    }
}
