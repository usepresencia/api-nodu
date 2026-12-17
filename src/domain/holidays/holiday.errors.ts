/**
 * Erros de domínio dos feriados da empresa.
 *
 * @module holiday.errors
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';

/** A data já é feriado nacional. */
export const nationalDate = () =>
    new DomainError(ErrorCode.CONFLICT, 'Esta data já é feriado nacional.');

/** A empresa já tem um feriado ativo na data. */
export const dateTaken = () =>
    new DomainError(ErrorCode.CONFLICT, 'Já existe um feriado nesta data.');

/** A empresa não tem o feriado informado. */
export const holidayNotFound = () =>
    new DomainError(ErrorCode.NOT_FOUND, 'Feriado não encontrado.');
