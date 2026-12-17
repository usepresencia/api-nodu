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
    HttpException,
    Logger,
    PayloadTooLargeException,
    ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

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
        vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
        vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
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

    it.each([
        [
            new PayloadTooLargeException('detalhe técnico'),
            413,
            'PAYLOAD_TOO_LARGE',
            'O conteúdo enviado passa do limite permitido.',
        ],
        [new HttpException('Mensagem pública.', 400), 400, 'VALIDATION_ERROR', 'Mensagem pública.'],
        [
            new HttpException({ message: ['campo inválido'], errors: { name: ['x'] } }, 400),
            400,
            'VALIDATION_ERROR',
            'Http Exception',
        ],
    ])('mantém o corpo público de %s', (exception, expectedStatus, code, message) => {
        const { host, status, json } = fakeHost();
        new GlobalExceptionFilter().catch(exception, host);
        expect(status).toHaveBeenCalledExactlyOnceWith(expectedStatus);
        expect(json).toHaveBeenCalledExactlyOnceWith({
            statusCode: expectedStatus,
            code,
            message,
            correlationId: 'corr-1234',
            ...(exception.getResponse() instanceof Object && expectedStatus === 400
                ? { errors: { name: ['x'] } }
                : {}),
        });
    });

    it('erro do Prisma responde a mensagem genérica, sem SQL, tabela nem pilha', () => {
        const { host, status, json } = fakeHost();
        const error = new Prisma.PrismaClientKnownRequestError(
            'Invalid `prisma.profile.create()` invocation: INSERT INTO "profiles" failed',
            { code: 'P2002', clientVersion: 'test' },
        );
        new GlobalExceptionFilter().catch(error, host);

        expect(status).toHaveBeenCalledWith(500);
        const body = JSON.stringify(json.mock.calls[0]?.[0]);
        expect(body).toContain('Não foi possível concluir esta operação.');
        for (const leak of ['INSERT', 'profiles', 'prisma', 'P2002', 'at ']) {
            expect(body).not.toContain(leak);
        }
    });

    it('registra errorLogEntry: 5xx em error com name e stack, 4xx em warn sem pilha, rota sem query', () => {
        const error = vi.spyOn(Logger.prototype, 'error');
        const warn = vi.spyOn(Logger.prototype, 'warn');
        error.mockClear();
        warn.mockClear();
        const first = fakeHost();
        new GlobalExceptionFilter().catch(new TypeError('x'), first.host);
        const second = fakeHost();
        new GlobalExceptionFilter().catch(new BadRequestException('ruim'), second.host);

        expect(error).toHaveBeenCalledWith(
            expect.any(String),
            expect.objectContaining({
                correlationId: 'corr-1234',
                method: 'GET',
                route: '/api/v1/x',
                status: 500,
                name: 'TypeError',
                stack: expect.stringContaining('    at ') as unknown,
            }),
        );
        const warned = warn.mock.calls[0]?.[1] as Record<string, unknown>;
        expect(warned).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
        expect(warned).not.toHaveProperty('stack');
    });
});
