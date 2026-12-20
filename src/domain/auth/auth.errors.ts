/**
 * Fábricas de erros da autenticação central.
 * @module auth.errors
 * @author presencia.com.br
 */
import { DomainError, FORBIDDEN_MESSAGE } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
/** Cria a recusa de acesso. */
export const sessionExpired = () =>
    new DomainError(ErrorCode.UNAUTHORIZED, 'Entre novamente para continuar.');
/** Cria a recusa de acesso. */
export const authUnavailable = () =>
    new DomainError(
        ErrorCode.SERVICE_UNAVAILABLE,
        'Não foi possível verificar o acesso. Tente novamente.',
    );
/** Recusa escopo insuficiente. */
export const insufficientScope = () => new DomainError(ErrorCode.FORBIDDEN, FORBIDDEN_MESSAGE);
