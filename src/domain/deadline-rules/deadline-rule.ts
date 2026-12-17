/**
 * Regra de prazo cadastrada pela empresa para um evento do catálogo.
 *
 * @module deadline-rule
 * @author presencia.com.br
 */
import type { Role } from '@/domain/access/role.js';

/** Unidades em que um prazo é contado. */
export const DEADLINE_UNITS = ['business_hours', 'business_days', 'calendar_days'] as const;

/** Unidade do deslocamento: horas úteis, dias úteis ou dias corridos. */
export type DeadlineUnit = (typeof DEADLINE_UNITS)[number];

/** Regra de prazo de uma empresa; `event` é o código do evento no catálogo e `defaultValue` é a versão 0. */
export type DeadlineRule = {
    id: string;
    name: string;
    event: string;
    offset: number;
    unit: DeadlineUnit;
    role: Role;
    active: boolean;
    version: number;
    archivedAt: Date | null;
    createdAt: Date;
    defaultValue: DeadlineRuleValue;
};

/** Valor versionado da regra: tudo o que o proprietário edita (o evento nunca muda). */
export type DeadlineRuleValue = Pick<DeadlineRule, 'name' | 'offset' | 'unit' | 'role' | 'active'>;
