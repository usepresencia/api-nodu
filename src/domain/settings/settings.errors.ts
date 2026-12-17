/**
 * Erros de domínio das configurações.
 *
 * @module settings.errors
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';

/** O valor informado para uma configuração é inválido. */
export const settingInvalid = (message: string) =>
    new DomainError(ErrorCode.SETTING_INVALID, message);
