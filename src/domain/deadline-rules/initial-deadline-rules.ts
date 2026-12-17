/**
 * Utilitários de persistência e conversão de dados.
 *
 * @module initial-deadline-rules
 * @author presencia.com.br
 */
import { DEADLINE_EVENTS } from './deadline-events.js';
/** Monta os valores iniciais e os padrões das regras de prazo. */
export function initialDeadlineRules() {
    return DEADLINE_EVENTS.map(event => {
        const value = { ...event.initialRule, active: true };
        return { ...value, event: event.code, defaultValue: { ...value } };
    });
}
