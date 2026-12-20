/**
 * Utilitários de persistência e conversão de dados.
 *
 * @module deadline-rule-fixtures
 * @author presencia.com.br
 */
import { DEADLINE_EVENTS } from '@/domain/deadline-rules/deadline-events.js';
/** Monta os valores iniciais e os padrões das regras de prazo. */
export function initialDeadlineRules() {
    return DEADLINE_EVENTS.map(event => {
        const value = {
            name: event.label,
            offset: event.code === 'handoff_new' ? 2 : 1,
            unit: 'business_hours' as const,
            role: event.code === 'handoff_new' ? ('strategy' as const) : ('performance' as const),
            active: true,
        };
        return { ...value, event: event.code, defaultValue: { ...value } };
    });
}
