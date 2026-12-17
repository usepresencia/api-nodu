/**
 * Testes dos cabeçalhos de segurança.
 *
 * @module security-headers.spec
 * @author presencia.com.br
 */
import { securityHeaders } from '@/presentation/common/security-headers.js';
import type { NextFunction, Request, Response } from 'express';

function run(production: boolean) {
    const headers: Record<string, string> = {};
    const setHeader = vi.fn((name: string, value: string) => {
        headers[name] = value;
    });
    const next = vi.fn() as NextFunction;
    securityHeaders({ production })({} as Request, { setHeader } as unknown as Response, next);
    return { headers, next };
}

describe('securityHeaders', () => {
    it('grava os cabeçalhos fixos, segue adiante', () => {
        const { headers, next } = run(false);
        expect(headers).toEqual({
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Referrer-Policy': 'strict-origin-when-cross-origin',
            'Permissions-Policy': 'camera=(), microphone=(self), geolocation=()',
        });
        expect(next).toHaveBeenCalledOnce();
    });

    it('em produção acrescenta o HSTS', () => {
        expect(run(true).headers['Strict-Transport-Security']).toBe(
            'max-age=31536000; includeSubDomains',
        );
    });
});
