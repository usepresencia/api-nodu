/**
 * Erros de domínio das regras de prazo.
 *
 * @module deadline-rule.errors
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
/** Valor semanticamente inválido para a regra. */
export const invalidDeadlineRule = (message: string) =>
    new DomainError(ErrorCode.VALUE_INVALID, message);

/** A empresa não tem a regra informada. */
export const deadlineRuleNotFound = () =>
    new DomainError(ErrorCode.NOT_FOUND, 'Regra de prazo não encontrada.');

/** O evento não está no catálogo. */
export const unknownDeadlineEvent = () => invalidDeadlineRule('Evento fora do catálogo.');

/** O evento não aceita a unidade informada. */
export const unitNotAccepted = () =>
    invalidDeadlineRule('Este evento não aceita a unidade escolhida.');
