/**
 * Testes do mapa de códigos de erro para status HTTP.
 *
 * @module error-codes.spec
 * @author presencia.com.br
 */
import { ErrorCode, statusForCode } from '@/domain/errors/error-codes.js';

describe('statusForCode', () => {
    it.each([
        [ErrorCode.VALIDATION_ERROR, 400],
        [ErrorCode.UNAUTHORIZED, 401],
        [ErrorCode.FORBIDDEN, 403],
        [ErrorCode.NOT_FOUND, 404],
        [ErrorCode.CONFLICT, 409],
        [ErrorCode.INTERNAL_ERROR, 500],
        [ErrorCode.SERVICE_UNAVAILABLE, 503],
        [ErrorCode.ACCESS_NOT_GRANTED, 403],
        [ErrorCode.PANEL_FORBIDDEN, 403],
        [ErrorCode.FINANCIAL_FORBIDDEN, 403],
        [ErrorCode.PROFILE_NAME_INVALID, 400],
    ])('mapeia %s para %i', (code, status) => {
        expect(statusForCode(code)).toBe(status);
    });
});
