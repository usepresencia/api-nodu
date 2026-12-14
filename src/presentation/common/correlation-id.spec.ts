/**
 * Testes do identificador de correlação.
 *
 * @module correlation-id.spec
 * @author presencia.com.br
 */
import {
    CORRELATION_HEADER,
    correlationIdMiddleware,
    resolveCorrelationId,
} from '@/infrastructure/logging/correlation-id.js';
import type { NextFunction, Request, Response } from 'express';

const UUID = /^[0-9a-f-]{36}$/;

describe('resolveCorrelationId', () => {
    it('mantém um id seguro recebido', () => {
        expect(resolveCorrelationId('abc_DEF-123')).toBe('abc_DEF-123');
    });

    it('usa o primeiro valor quando o cabeçalho vem repetido', () => {
        expect(resolveCorrelationId(['primeiro-id', 'segundo-id'])).toBe('primeiro-id');
    });

    it.each([[undefined], ['curto'], ['tem espaço no meio'], ['<script>alert(1)</script>']])(
        'gera um UUID para %j',
        incoming => {
            expect(resolveCorrelationId(incoming)).toMatch(UUID);
        },
    );
});

describe('correlationIdMiddleware', () => {
    it('grava o mesmo id na requisição e na resposta e segue adiante', () => {
        const req = { headers: {} } as Request;
        const setHeader = vi.fn();
        const next = vi.fn() as NextFunction;

        correlationIdMiddleware(req, { setHeader } as unknown as Response, next);

        const id = req.headers[CORRELATION_HEADER];
        expect(id).toMatch(UUID);
        expect(setHeader).toHaveBeenCalledWith(CORRELATION_HEADER, id);
        expect(next).toHaveBeenCalledOnce();
    });
});
