/**
 * Classificação de qualquer valor lançado em status HTTP e código de erro.
 *
 * @module exception-classifier
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { statusForCode } from '@/presentation/errors/status-for-code.js';
import { HttpException } from '@nestjs/common';

const CODE_BY_STATUS: Record<number, ErrorCode> = {
    400: ErrorCode.VALIDATION_ERROR,
    401: ErrorCode.UNAUTHORIZED,
    403: ErrorCode.FORBIDDEN,
    404: ErrorCode.NOT_FOUND,
    409: ErrorCode.CONFLICT,
    413: ErrorCode.PAYLOAD_TOO_LARGE,
    429: ErrorCode.TOO_MANY_REQUESTS,
    503: ErrorCode.SERVICE_UNAVAILABLE,
};

function codeForStatus(status: number): ErrorCode {
    const known = CODE_BY_STATUS[status];
    if (known) return known;
    return status >= 500 ? ErrorCode.INTERNAL_ERROR : ErrorCode.VALIDATION_ERROR;
}

/** Determina o status HTTP e o código de erro de qualquer valor lançado. */
export function classifyException(exception: unknown): { status: number; code: ErrorCode } {
    if (exception instanceof DomainError) {
        return { status: statusForCode(exception.code), code: exception.code };
    }
    if (exception instanceof HttpException) {
        const status = exception.getStatus();
        return { status, code: codeForStatus(status) };
    }
    return { status: 500, code: ErrorCode.INTERNAL_ERROR };
}
