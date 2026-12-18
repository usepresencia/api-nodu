/**
 * Catálogo dos eventos de comportamento que disparam prazos.
 *
 * @module deadline-events
 * @author presencia.com.br
 */
import type { DeadlineUnit } from '@/domain/deadline-rules/deadline-rule.js';

/** Evento do catálogo: código, rótulo e unidades aceitas. */
export type DeadlineEvent = {
    code: 'handoff_new' | 'campaign_stalled';
    label: string;
    units: readonly DeadlineUnit[];
};

/** Eventos cujos prazos o legado documenta (RN-029 e RN-221). */
export const DEADLINE_EVENTS: readonly DeadlineEvent[] = [
    {
        code: 'handoff_new',
        label: 'Passagem nova sem atendimento',
        units: ['business_hours', 'business_days'],
    },
    {
        code: 'campaign_stalled',
        label: 'Campanha parada',
        units: ['business_hours', 'business_days'],
    },
];

/** Localiza um evento do catálogo pelo código estável. */
export const findDeadlineEvent = (code: string) =>
    DEADLINE_EVENTS.find(event => event.code === code);
