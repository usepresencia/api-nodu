/**
 * Filtro global que converte qualquer exceção em resposta JSON com código e correlação.
 *
 * @module global-exception.filter
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { CORRELATION_HEADER } from '@/presentation/common/correlation-id.js';
import { errorLogEntry } from '@/presentation/common/request-log.js';
import { classifyException } from '@/presentation/errors/exception-classifier.js';
import { RateLimitExceededException } from '@/presentation/errors/rate-limit-exceeded.exception.js';
import {
    type ArgumentsHost,
    Catch,
    type ExceptionFilter,
    HttpException,
    Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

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

/**
 * Responde `{ statusCode, code, message, correlationId }`; em 5xx o detalhe fica só no log, salvo
 * a mensagem de serviço indisponível (503), escrita para o usuário.
 */
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
    private readonly logger = new Logger(GlobalExceptionFilter.name);

    catch(exception: unknown, host: ArgumentsHost): void {
        const http = host.switchToHttp();
        const response = http.getResponse<Response>();
        const request = http.getRequest<Request>();
        const correlationId = String(response.getHeader(CORRELATION_HEADER) ?? '');
        const { status, code } = classifyException(exception);
        const entry = errorLogEntry({
            correlationId,
            method: request.method,
            route: request.originalUrl || request.url,
            status,
            code,
            error: exception,
        });

        if (status >= 500) {
            this.logger.error('Falha ao processar a requisição', entry);
            const message =
                code === ErrorCode.SERVICE_UNAVAILABLE
                    ? clientDetails(exception).message
                    : SERVER_ERROR_MESSAGE;
            response.status(status).json({ statusCode: status, code, message, correlationId });
            return;
        }
        this.logger.warn('Requisição recusada', entry);
        if (exception instanceof RateLimitExceededException) {
            response.setHeader('Retry-After', String(exception.retryAfterSeconds));
        }
        const fixed = FIXED_MESSAGE_BY_CODE[code];
        if (fixed) {
            response
                .status(status)
                .json({ statusCode: status, code, message: fixed, correlationId });
            return;
        }
        response
            .status(status)
            .json({ statusCode: status, code, ...clientDetails(exception), correlationId });
    }
}
