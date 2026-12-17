/**
 * Testes da classificação de exceções em status e código.
 *
 * @module exception-classifier.spec
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { classifyException } from '@/presentation/errors/exception-classifier.js';
import {
    BadRequestException,
    ForbiddenException,
    HttpException,
    NotFoundException,
    PayloadTooLargeException,
    ServiceUnavailableException,
} from '@nestjs/common';

describe('classifyException', () => {
    it('classifica DomainError pelo código', () => {
        expect(classifyException(new DomainError(ErrorCode.PANEL_FORBIDDEN, 'x'))).toEqual({
            status: 403,
            code: 'PANEL_FORBIDDEN',
        });
    });

    it.each([
        [new BadRequestException(), 400, 'VALIDATION_ERROR'],
        [new ForbiddenException(), 403, 'FORBIDDEN'],
        [new NotFoundException(), 404, 'NOT_FOUND'],
        [new PayloadTooLargeException(), 413, 'PAYLOAD_TOO_LARGE'],
        [new HttpException('x', 429), 429, 'TOO_MANY_REQUESTS'],
    ])('deriva o código do status de HttpException (%#)', (exception, status, code) => {
        expect(classifyException(exception)).toEqual({ status, code });
    });

    it('serviço indisponível vira 503 SERVICE_UNAVAILABLE', () => {
        expect(classifyException(new ServiceUnavailableException('x'))).toEqual({
            status: 503,
            code: 'SERVICE_UNAVAILABLE',
        });
    });

    it('trata erro desconhecido como 500', () => {
        expect(classifyException(new Error('boom'))).toEqual({
            status: 500,
            code: 'INTERNAL_ERROR',
        });
    });
});
