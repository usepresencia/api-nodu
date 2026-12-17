/**
 * Status HTTP de cada código de erro da API.
 *
 * @module status-for-code
 * @author presencia.com.br
 */
import type { ErrorCode } from '@/domain/errors/error-codes.js';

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
    SETTING_INVALID: 422,
    PAYLOAD_TOO_LARGE: 413,
    TOO_MANY_REQUESTS: 429,
};

/** Status HTTP correspondente a um código de erro. */
export function statusForCode(code: ErrorCode): number {
    return STATUS_BY_CODE[code];
}
