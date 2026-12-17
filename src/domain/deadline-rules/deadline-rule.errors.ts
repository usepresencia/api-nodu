/**
 * Erros de domínio das regras de prazo.
 *
 * @module deadline-rule.errors
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { settingInvalid } from '@/domain/settings/settings.errors.js';

/** A empresa não tem a regra informada. */
export const deadlineRuleNotFound = () =>
    new DomainError(ErrorCode.NOT_FOUND, 'Regra de prazo não encontrada.');

/** O evento não está no catálogo. */
export const unknownDeadlineEvent = () => settingInvalid('Evento fora do catálogo.');

/** O evento não aceita a unidade informada. */
export const unitNotAccepted = () => settingInvalid('Este evento não aceita a unidade escolhida.');
