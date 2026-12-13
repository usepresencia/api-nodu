/**
 * Códigos de erro estáveis da API e o status HTTP de cada um.
 *
 * @module error-codes
 * @author presencia.com.br
 */

/** Códigos devolvidos no campo `code` das respostas de erro. */
export const ErrorCode = {
    VALIDATION_ERROR: 'VALIDATION_ERROR',
    UNAUTHORIZED: 'UNAUTHORIZED',
    FORBIDDEN: 'FORBIDDEN',
    NOT_FOUND: 'NOT_FOUND',
    CONFLICT: 'CONFLICT',
    INTERNAL_ERROR: 'INTERNAL_ERROR',
    SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
    ACCESS_NOT_GRANTED: 'ACCESS_NOT_GRANTED',
    PANEL_FORBIDDEN: 'PANEL_FORBIDDEN',
    FINANCIAL_FORBIDDEN: 'FINANCIAL_FORBIDDEN',
    PROFILE_NAME_INVALID: 'PROFILE_NAME_INVALID',
} as const;

/** Um dos códigos de erro da API. */
export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

const STATUS_BY_CODE: Record<ErrorCode, number> = {
    VALIDATION_ERROR: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    INTERNAL_ERROR: 500,
    SERVICE_UNAVAILABLE: 503,
    ACCESS_NOT_GRANTED: 403,
    PANEL_FORBIDDEN: 403,
    FINANCIAL_FORBIDDEN: 403,
    PROFILE_NAME_INVALID: 400,
};

/** Status HTTP correspondente a um código de erro. */
export function statusForCode(code: ErrorCode): number {
    return STATUS_BY_CODE[code];
}
