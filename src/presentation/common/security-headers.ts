/**
 * Cabeçalhos de segurança das respostas da API (RNF-003).
 *
 * @module security-headers
 * @author presencia.com.br
 */
import type { RequestHandler } from 'express';

const HSTS = 'max-age=31536000; includeSubDomains';

/** Grava os cabeçalhos de segurança; o HSTS só vale em produção. */
export function securityHeaders(options: { production: boolean }): RequestHandler {
    return (_req, res, next) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Frame-Options', 'DENY');
        res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
        if (options.production) res.setHeader('Strict-Transport-Security', HSTS);
        res.removeHeader('X-Powered-By');
        next();
    };
}
