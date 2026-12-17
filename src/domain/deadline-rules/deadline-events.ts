/**
 * Catálogo dos eventos que disparam prazos, com a regra inicial semeada em toda empresa.
 *
 * @module deadline-events
 * @author presencia.com.br
 */
import type { DeadlineRule, DeadlineUnit } from '@/domain/deadline-rules/deadline-rule.js';

/** Evento do catálogo: código, rótulo, unidades aceitas e regra inicial da empresa. */
export type DeadlineEvent = {
    code: 'handoff_new' | 'campaign_stalled';
    label: string;
    units: readonly DeadlineUnit[];
    initialRule: Pick<DeadlineRule, 'name' | 'offset' | 'unit' | 'role'>;
};

/** Eventos cujos prazos o legado documenta (RN-029 e RN-221). */
export const DEADLINE_EVENTS: readonly DeadlineEvent[] = [
    {
        code: 'handoff_new',
        label: 'Passagem nova sem atendimento',
        units: ['business_hours', 'business_days'],
        initialRule: {
            name: 'Passagem nova sem atendimento',
            offset: 2,
            unit: 'business_hours',
            role: 'strategy',
        },
    },
    {
        code: 'campaign_stalled',
        label: 'Campanha parada',
        units: ['business_hours', 'business_days'],
        initialRule: {
            name: 'Campanha parada',
            offset: 1,
            unit: 'business_hours',
            role: 'performance',
        },
    },
];
