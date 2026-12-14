/**
 * Identificador de correlação que acompanha cada requisição nos logs e na resposta.
 *
 * @module correlation-id
 * @author presencia.com.br
 */
import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';

/** Cabeçalho HTTP que carrega o identificador de correlação. */
export const CORRELATION_HEADER = 'x-correlation-id';

const SAFE_ID = /^[A-Za-z0-9_-]{8,128}$/;

/** Devolve o id recebido quando é seguro; caso contrário, gera um UUID. */
export function resolveCorrelationId(incoming: unknown): string {
    const value = Array.isArray(incoming) ? (incoming[0] as unknown) : incoming;
    return typeof value === 'string' && SAFE_ID.test(value) ? value : randomUUID();
}

/** Garante o identificador de correlação na requisição e na resposta. */
export function correlationIdMiddleware(req: Request, res: Response, next: NextFunction): void {
    const id = resolveCorrelationId(req.headers[CORRELATION_HEADER]);
    req.headers[CORRELATION_HEADER] = id;
    res.setHeader(CORRELATION_HEADER, id);
    next();
}
