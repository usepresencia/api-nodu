/**
 * Testes do filtro global de exceções.
 *
 * @module global-exception.filter.spec
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { RateLimitExceededException } from '@/presentation/errors/rate-limit-exceeded.exception.js';
import { GlobalExceptionFilter } from '@/presentation/filters/global-exception.filter.js';
import {
    type ArgumentsHost,
    BadRequestException,
    ServiceUnavailableException,
} from '@nestjs/common';

function fakeHost() {
    const json = vi.fn();
    const status = vi.fn(() => ({ json }));
    const setHeader = vi.fn();
    const response = { status, setHeader, getHeader: () => 'corr-1234' };
    const request = { method: 'GET', url: '/api/v1/x', headers: {} };
    const host = {
        switchToHttp: () => ({ getResponse: () => response, getRequest: () => request }),
    } as unknown as ArgumentsHost;
    return { host, status, json, setHeader };
}

describe('GlobalExceptionFilter', () => {
    beforeEach(() => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    it('RNF-007: em erro 500 não expõe a mensagem interna', () => {
        const { host, status, json } = fakeHost();
        new GlobalExceptionFilter().catch(new Error('senha do banco'), host);

        expect(status).toHaveBeenCalledWith(500);
        expect(json).toHaveBeenCalledWith({
            statusCode: 500,
            code: 'INTERNAL_ERROR',
            message: 'Não foi possível concluir esta operação.',
            correlationId: 'corr-1234',
        });
    });

    it('503 mantém a mensagem escrita para o usuário', () => {
        const { host, status, json } = fakeHost();
        new GlobalExceptionFilter().catch(
            new ServiceUnavailableException(
                'Não foi possível verificar o acesso. Tente novamente.',
            ),
            host,
        );

        expect(status).toHaveBeenCalledWith(503);
        expect(json).toHaveBeenCalledWith({
            statusCode: 503,
            code: 'SERVICE_UNAVAILABLE',
            message: 'Não foi possível verificar o acesso. Tente novamente.',
            correlationId: 'corr-1234',
        });
    });

    it('em erro 4xx de domínio devolve a mensagem e o código', () => {
        const { host, status, json } = fakeHost();
        new GlobalExceptionFilter().catch(
            new DomainError(
                ErrorCode.PROFILE_NAME_INVALID,
                'O nome precisa ter de 2 a 80 caracteres.',
            ),
            host,
        );

        expect(status).toHaveBeenCalledWith(400);
        expect(json).toHaveBeenCalledWith({
            statusCode: 400,
            code: 'PROFILE_NAME_INVALID',
            message: 'O nome precisa ter de 2 a 80 caracteres.',
            correlationId: 'corr-1234',
        });
    });

    it('preserva os erros por campo de uma validação', () => {
        const { host, json } = fakeHost();
        new GlobalExceptionFilter().catch(
            new BadRequestException({ message: 'Revise as informações.', errors: { name: ['x'] } }),
            host,
        );

        expect(json).toHaveBeenCalledWith(
            expect.objectContaining({
                statusCode: 400,
                code: 'VALIDATION_ERROR',
                message: 'Revise as informações.',
                errors: { name: ['x'] },
            }),
        );
    });

    it('429 grava Retry-After e responde a mensagem fixa', () => {
        const { host, status, json, setHeader } = fakeHost();
        new GlobalExceptionFilter().catch(new RateLimitExceededException(42), host);

        expect(setHeader).toHaveBeenCalledWith('Retry-After', '42');
        expect(status).toHaveBeenCalledWith(429);
        expect(json).toHaveBeenCalledWith({
            statusCode: 429,
            code: 'TOO_MANY_REQUESTS',
            message: 'Muitas tentativas. Aguarde um pouco e tente de novo.',
            correlationId: 'corr-1234',
        });
    });
});
