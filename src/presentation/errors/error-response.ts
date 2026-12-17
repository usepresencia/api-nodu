/**
 * Corpo público das respostas de erro HTTP.
 *
 * @module error-response
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { HttpException } from '@nestjs/common';

const SERVER_ERROR_MESSAGE = 'Não foi possível concluir esta operação.';

/** Mensagens fixas de códigos cujo texto do framework não deve chegar ao cliente. */
const FIXED_MESSAGE_BY_CODE: Partial<Record<ErrorCode, string>> = {
    PAYLOAD_TOO_LARGE: 'O conteúdo enviado passa do limite permitido.',
    TOO_MANY_REQUESTS: 'Muitas tentativas. Aguarde um pouco e tente de novo.',
};

/** Mensagem e erros por campo que podem ser mostrados ao cliente em um erro 4xx. */
function clientDetails(exception: unknown): { message: string; errors?: unknown } {
    if (exception instanceof DomainError) return { message: exception.message };
    if (!(exception instanceof HttpException)) return { message: SERVER_ERROR_MESSAGE };
    const body = exception.getResponse();
    if (typeof body === 'string') return { message: body };
    const { message, errors } = body as { message?: unknown; errors?: unknown };
    return {
        message: typeof message === 'string' ? message : exception.message,
        ...(errors === undefined ? {} : { errors }),
    };
}

/** Monta a resposta de erro, preservando mensagens públicas e ocultando detalhes internos. */
export function errorResponseBody(
    exception: unknown,
    status: number,
    code: ErrorCode,
    correlationId: string,
) {
    if (status >= 500) {
        const message =
            code === ErrorCode.SERVICE_UNAVAILABLE
                ? clientDetails(exception).message
                : SERVER_ERROR_MESSAGE;
        return { statusCode: status, code, message, correlationId };
    }
    const fixed = FIXED_MESSAGE_BY_CODE[code];
    return {
        statusCode: status,
        code,
        ...(fixed ? { message: fixed } : clientDetails(exception)),
        correlationId,
    };
}
