/**
 * Valor versionado da regra de prazo e a sua validação contra o catálogo de eventos.
 *
 * @module deadline-rule-value
 * @author presencia.com.br
 */
import { ROLES } from '@/domain/access/role.js';
import { DEADLINE_EVENTS } from '@/domain/deadline-rules/deadline-events.js';
import {
    unitNotAccepted,
    unknownDeadlineEvent,
} from '@/domain/deadline-rules/deadline-rule.errors.js';
import {
    DEADLINE_UNITS,
    type DeadlineRule,
    type DeadlineRuleValue,
} from '@/domain/deadline-rules/deadline-rule.js';
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { z } from 'zod';

/** Maior deslocamento aceito, em qualquer unidade. */
const MAX_OFFSET = 999;

/** Esquema dos campos editáveis da regra, sem o uso (a criação não o recebe). */
export const deadlineRuleFieldsSchema = z.object({
    name: z
        .string('Informe o nome da regra.')
        .trim()
        .min(2, 'O nome deve ter de 2 a 80 caracteres.')
        .max(80, 'O nome deve ter de 2 a 80 caracteres.'),
    offset: z
        .number('Informe o prazo como número inteiro.')
        .int('Informe o prazo como número inteiro.')
        .min(1, `O prazo deve ser de 1 a ${MAX_OFFSET}.`)
        .max(MAX_OFFSET, `O prazo deve ser de 1 a ${MAX_OFFSET}.`),
    unit: z.enum(DEADLINE_UNITS, 'Escolha a unidade do prazo.'),
    role: z.enum(ROLES, 'Escolha o papel responsável.'),
});

/** Esquema do valor versionado: os campos editáveis e se a regra está em uso. */
export const deadlineRuleValueSchema = deadlineRuleFieldsSchema
    .extend({ active: z.boolean('Informe se a regra está em uso.') })
    .strict();

/** Valor versionado atual da regra. */
export const deadlineRuleValue = ({
    name,
    offset,
    unit,
    role,
    active,
}: DeadlineRule): DeadlineRuleValue => ({
    name,
    offset,
    unit,
    role,
    active,
});

/**
 * Valida o valor pelo esquema e a unidade pelo evento da regra.
 *
 * @throws DomainError `VALIDATION_ERROR` se o esquema recusa; `SETTING_INVALID` se o evento não está
 *   no catálogo ou não aceita a unidade
 */
export function validateDeadlineRuleValue(event: string, value: unknown): DeadlineRuleValue {
    const result = deadlineRuleValueSchema.safeParse(value);
    if (!result.success) {
        throw new DomainError(
            ErrorCode.VALIDATION_ERROR,
            result.error.issues[0]?.message ?? 'Valor inválido.',
        );
    }
    const entry = DEADLINE_EVENTS.find(candidate => candidate.code === event);
    if (!entry) throw unknownDeadlineEvent();
    if (!entry.units.includes(result.data.unit)) throw unitNotAccepted();
    return result.data;
}
