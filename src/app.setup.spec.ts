/**
 * Testes da configuração da aplicação HTTP.
 *
 * @module app.setup.spec
 * @author presencia.com.br
 */
import { configureApp } from '@/app.setup.js';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { RequestHandler } from 'express';

function buildApp(nodeEnv: string) {
    const used: RequestHandler[] = [];
    const config = {
        get: (key: string) => (key === 'NODE_ENV' ? nodeEnv : 'http://localhost'),
    };
    const app = {
        get: (token: unknown) => (token === ConfigService ? config : undefined),
        disable: vi.fn(),
        use: (handler: RequestHandler) => used.push(handler),
        useBodyParser: vi.fn(),
        setGlobalPrefix: vi.fn(),
        enableCors: vi.fn(),
        useGlobalFilters: vi.fn(),
    };
    return { app: app as unknown as NestExpressApplication, used, raw: app };
}

function hstsAfter(nodeEnv: string): string | undefined {
    const { app, used } = buildApp(nodeEnv);
    configureApp(app);
    const headers: Record<string, string> = {};
    const res = { setHeader: (k: string, v: string) => (headers[k] = v), removeHeader: vi.fn() };
    for (const handler of used) {
        handler({ headers: {} } as never, res as never, () => undefined);
    }
    return headers['Strict-Transport-Security'];
}

describe('configureApp', () => {
    it('lê NODE_ENV do ConfigService: HSTS só em produção', () => {
        const saved = process.env.NODE_ENV;
        process.env.NODE_ENV = 'test';
        try {
            expect(hstsAfter('production')).toBeDefined();
            expect(hstsAfter('development')).toBeUndefined();
        } finally {
            process.env.NODE_ENV = saved;
        }
    });

    it('desliga o X-Powered-By do Express', () => {
        const { app, raw } = buildApp('test');
        configureApp(app);
        expect(raw.disable).toHaveBeenCalledWith('x-powered-by');
    });
});
