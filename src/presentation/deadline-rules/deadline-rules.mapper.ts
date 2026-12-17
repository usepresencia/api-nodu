/**
 * Conversão das regras de prazo e do catálogo de eventos para a resposta da API.
 *
 * @module deadline-rules.mapper
 * @author presencia.com.br
 */
import type { DeadlineRuleEntry } from '@/application/deadline-rules/example-due-at.service.js';
import type { Role } from '@/domain/access/role.js';
import type { DeadlineEvent } from '@/domain/deadline-rules/deadline-events.js';
import { DEADLINE_EVENTS } from '@/domain/deadline-rules/deadline-events.js';
import type { DeadlineUnit } from '@/domain/deadline-rules/deadline-rule.js';

/** Regra como a API devolve. */
export type DeadlineRuleResponse = {
    id: string;
    name: string;
    event: string;
    eventLabel: string;
    offset: number;
    unit: DeadlineUnit;
    role: Role;
    active: boolean;
    version: number;
    archivedAt: string | null;
    exampleDueAt: string;
};

/** Evento do catálogo como a API devolve. */
export type DeadlineEventResponse = { code: string; label: string; units: readonly DeadlineUnit[] };

/** Resposta da regra, com o rótulo do evento e as datas em texto ISO. */
export function toDeadlineRuleResponse(rule: DeadlineRuleEntry): DeadlineRuleResponse {
    return {
        id: rule.id,
        name: rule.name,
        event: rule.event,
        eventLabel: DEADLINE_EVENTS.find(event => event.code === rule.event)?.label ?? rule.event,
        offset: rule.offset,
        unit: rule.unit,
        role: rule.role,
        active: rule.active,
        version: rule.version,
        archivedAt: rule.archivedAt?.toISOString() ?? null,
        exampleDueAt: rule.exampleDueAt.toISOString(),
    };
}

/** Resposta do evento, sem a regra inicial. */
export const toDeadlineEventResponse = ({
    code,
    label,
    units,
}: DeadlineEvent): DeadlineEventResponse => ({ code, label, units });
