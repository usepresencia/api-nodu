/**
 * Códigos de erro estáveis da API.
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
    SETTING_INVALID: 'SETTING_INVALID',
    PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
    TOO_MANY_REQUESTS: 'TOO_MANY_REQUESTS',
} as const;

/** Um dos códigos de erro da API. */
export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];
