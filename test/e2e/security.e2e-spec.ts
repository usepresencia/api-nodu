/**
 * Teste e2e dos cabeçalhos de segurança e do limite de corpo.
 *
 * @module security.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { configureApp } from '@/app.setup.js';
import { Public } from '@/presentation/auth/public.decorator.js';
import { RATE_LIMIT } from '@/presentation/common/rate-limit.guard.js';
import { ConsoleLogger, Controller, Get, Post } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { TEST_WORKSPACE_ID, TEST_WORKSPACE_NAME } from './support/memberships.js';
import { testIssuer } from './support/test-issuer.js';

const tokenOf = (sub: string, email: string) =>
    `Bearer ${testIssuer.sign({
        sub,
        firebase_uid: `fb-${sub}`,
        firebase_project: 'demo-nodu',
        email,
        tenant: TEST_WORKSPACE_ID,
        tenantName: TEST_WORKSPACE_NAME,
        noduMemberships: [
            { companyId: TEST_WORKSPACE_ID, role: 'owner', name: TEST_WORKSPACE_NAME },
        ],
        email_verified: true,
        name: 'Pessoa owner',
    })}`;

const token = tokenOf('sub-owner-security', 'owner@security.com');

/** Rotas que só existem neste e2e, para forçar erros internos. */
@Controller('test-errors')
class FailingController {
    @Public()
    @Get('unhandled')
    unhandled(): never {
        throw new Error('connection to 10.0.0.5:5432 refused, password=hunter2');
    }

    @Public()
    @Get('prisma')
    prisma(): never {
        throw new Prisma.PrismaClientKnownRequestError(
            'Invalid `prisma.profile.findMany()`: SELECT "profiles"."email" FROM "profiles"',
            { code: 'P2010', clientVersion: 'test' },
        );
    }

    @Public()
    @Post('boom')
    boom(): never {
        throw new Error('falha com segredo exceptionsecret');
    }
}

const LEAKS = ['stack', 'at ', 'SELECT', 'profiles', 'prisma', 'P2010', '10.0.0.5', 'hunter2'];

describe('Segurança da api', () => {
    let app: NestExpressApplication;

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [AppModule],
            controllers: [FailingController],
        })
            .overrideProvider(RATE_LIMIT)
            .useValue({ limit: 3, windowMs: 60_000 })
            .compile();
        app = moduleRef.createNestApplication<NestExpressApplication>({ rawBody: true });
        configureApp(app);
        app.useLogger(false);
        await app.init();
    });

    afterAll(async () => {
        await app.close();
    });

    it('o health traz os cabeçalhos de segurança, sem X-Powered-By e sem HSTS fora de produção', async () => {
        const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
        expect(res.headers['x-content-type-options']).toBe('nosniff');
        expect(res.headers['x-frame-options']).toBe('DENY');
        expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
        expect(res.headers['permissions-policy']).toBe(
            'camera=(), microphone=(self), geolocation=()',
        );
        expect(res.headers['x-powered-by']).toBeUndefined();
        expect(res.headers['strict-transport-security']).toBeUndefined();
    });

    function expectSecurityHeaders(headers: Record<string, unknown>): void {
        expect(headers['x-content-type-options']).toBe('nosniff');
        expect(headers['x-frame-options']).toBe('DENY');
        expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
        expect(headers['permissions-policy']).toBe('camera=(), microphone=(self), geolocation=()');
        expect(headers['x-powered-by']).toBeUndefined();
    }

    it('o 401 também traz os cabeçalhos de segurança', async () => {
        const res = await request(app.getHttpServer()).get('/api/v1/me').expect(401);
        expectSecurityHeaders(res.headers);
    });

    it('JSON acima de 1mb responde 413 PAYLOAD_TOO_LARGE sem detalhe do body-parser', async () => {
        const res = await request(app.getHttpServer())
            .put('/api/v1/config/brand')
            .set('Authorization', token)
            .set('Content-Type', 'application/json')
            .send(JSON.stringify({ value: 'x'.repeat(1024 * 1024 + 10), version: 0 }))
            .expect(413);
        expectSecurityHeaders(res.headers);
        const body = res.body as Record<string, unknown>;
        expect(body).toMatchObject({
            statusCode: 413,
            code: 'PAYLOAD_TOO_LARGE',
            message: 'O conteúdo enviado passa do limite permitido.',
        });
        expect(Object.keys(body).sort()).toEqual([
            'code',
            'correlationId',
            'message',
            'statusCode',
        ]);
    });

    it('a 4ª chamada da mesma identidade recebe 429 com Retry-After; outra identidade e o health seguem', async () => {
        const limited = tokenOf('sub-limit-a', 'a@security.com');
        const api = () => request(app.getHttpServer());
        for (let i = 0; i < 3; i += 1) {
            await api().get('/api/v1/me').set('Authorization', limited).expect(200);
        }
        const res = await api().get('/api/v1/me').set('Authorization', limited).expect(429);
        expect(Number(res.headers['retry-after'])).toBeGreaterThanOrEqual(1);
        expect(Number(res.headers['retry-after'])).toBeLessThanOrEqual(60);
        expect(res.body).toMatchObject({
            statusCode: 429,
            code: 'TOO_MANY_REQUESTS',
            message: 'Muitas tentativas. Aguarde um pouco e tente de novo.',
        });
        await api()
            .get('/api/v1/me')
            .set('Authorization', tokenOf('sub-limit-b', 'b@security.com'))
            .expect(200);
        for (let i = 0; i < 6; i += 1) await api().get('/api/v1/health').expect(200);
    });

    it('exceção não tratada e erro do Prisma respondem a mensagem genérica, sem pilha, SQL nem tabela', async () => {
        for (const path of ['unhandled', 'prisma']) {
            const res = await request(app.getHttpServer())
                .get(`/api/v1/test-errors/${path}`)
                .expect(500);
            expect(Object.keys(res.body as object).sort()).toEqual([
                'code',
                'correlationId',
                'message',
                'statusCode',
            ]);
            expect(res.body).toMatchObject({
                code: 'INTERNAL_ERROR',
                message: 'Não foi possível concluir esta operação.',
            });
            for (const leak of LEAKS) expect(res.text).not.toContain(leak);
        }
    });

    it('erro de validação responde sem detalhe interno', async () => {
        const res = await request(app.getHttpServer())
            .put('/api/v1/config/brand')
            .set('Authorization', token)
            .send({ value: 123, version: 'x' })
            .expect(400);
        expect(res.body).toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' });
        for (const leak of LEAKS) expect(res.text).not.toContain(leak);
    });

    it('o log de erro é uma linha JSON com correlação e sem authorization, cookie nem corpo', async () => {
        app.useLogger(new ConsoleLogger({ json: true, flattenParams: true }));
        const lines: string[] = [];
        const capture = (chunk: string | Uint8Array): boolean => {
            lines.push(String(chunk));
            return true;
        };
        const err = vi.spyOn(process.stderr, 'write').mockImplementation(capture);
        const out = vi.spyOn(process.stdout, 'write').mockImplementation(capture);
        let correlationId: string;
        try {
            const res = await request(app.getHttpServer())
                .post('/api/v1/test-errors/boom?token=querysecret')
                .set('Authorization', 'Bearer abc.def.ghi')
                .set('Cookie', 'sid=cookiesecret')
                .send({ password: 'bodysecret' })
                .expect(500);
            correlationId = (res.body as { correlationId: string }).correlationId;
        } finally {
            err.mockRestore();
            out.mockRestore();
        }
        const line = lines.find(l => l.includes(correlationId));
        expect(line).toBeDefined();
        const parsed = JSON.parse(line as string) as Record<string, unknown>;
        expect(parsed).toMatchObject({
            level: 'error',
            correlationId,
            method: 'POST',
            route: '/api/v1/test-errors/boom',
            status: 500,
            name: 'Error',
        });
        expect(parsed.message).toBe('Falha ao processar a requisição');
        for (const secret of [
            'abc.def.ghi',
            'cookiesecret',
            'bodysecret',
            'querysecret',
            'exceptionsecret',
        ]) {
            expect(line).not.toContain(secret);
        }
    });
});
