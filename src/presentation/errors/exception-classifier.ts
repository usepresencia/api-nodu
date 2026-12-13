/**
 * Classificação de qualquer valor lançado em status HTTP e código de erro.
 *
 * @module exception-classifier
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode, statusForCode } from '@/domain/errors/error-codes.js';
import { HttpException } from '@nestjs/common';

/** Exceção HTTP que carrega um código de erro próprio da API. */
export class CodedHttpException extends HttpException {
    constructor(
        status: number,
        readonly code: ErrorCode,
        message: string,
    ) {
        super({ statusCode: status, message }, status);
    }
}

const CODE_BY_STATUS: Record<number, ErrorCode> = {
    400: ErrorCode.VALIDATION_ERROR,
    401: ErrorCode.UNAUTHORIZED,
    403: ErrorCode.FORBIDDEN,
    404: ErrorCode.NOT_FOUND,
    409: ErrorCode.CONFLICT,
};

function codeForStatus(status: number): ErrorCode {
    if (status >= 500) return ErrorCode.INTERNAL_ERROR;
    return CODE_BY_STATUS[status] ?? ErrorCode.VALIDATION_ERROR;
}

/** Determina o status HTTP e o código de erro de qualquer valor lançado. */
export function classifyException(exception: unknown): { status: number; code: ErrorCode } {
    if (exception instanceof DomainError) {
        return { status: statusForCode(exception.code), code: exception.code };
    }
    if (exception instanceof CodedHttpException) {
        return { status: exception.getStatus(), code: exception.code };
    }
    if (exception instanceof HttpException) {
        const status = exception.getStatus();
        return { status, code: codeForStatus(status) };
    }
    return { status: 500, code: ErrorCode.INTERNAL_ERROR };
}
