/**
 * Filtro global que converte qualquer exceção em resposta JSON com código e correlação.
 *
 * @module global-exception.filter
 * @author presencia.com.br
 */
import { CORRELATION_HEADER } from '@/presentation/common/correlation-id.js';
import { errorLogEntry } from '@/presentation/common/request-log.js';
import { errorResponseBody } from '@/presentation/errors/error-response.js';
import { classifyException } from '@/presentation/errors/exception-classifier.js';
import { RateLimitExceededException } from '@/presentation/errors/rate-limit-exceeded.exception.js';
import { type ArgumentsHost, Catch, type ExceptionFilter, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';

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
        } else {
            this.logger.warn('Requisição recusada', entry);
        }
        if (exception instanceof RateLimitExceededException) {
            response.setHeader('Retry-After', String(exception.retryAfterSeconds));
        }
        response.status(status).json(errorResponseBody(exception, status, code, correlationId));
    }
}
