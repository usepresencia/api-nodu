/**
 * Teste e2e dos cabeçalhos de segurança e do limite de corpo.
 *
 * @module security.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { configureApp } from '@/app.setup.js';
import { RATE_LIMIT } from '@/presentation/common/rate-limit.guard.js';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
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

const token = `Bearer ${testIssuer.sign({
    sub: 'sub-owner-security',
    firebase_uid: 'fb-owner-security',
    firebase_project: 'demo-nodu',
    email: 'owner@security.com',
    tenant: TEST_WORKSPACE_ID,
    tenantName: TEST_WORKSPACE_NAME,
    noduMemberships: [{ companyId: TEST_WORKSPACE_ID, role: 'owner', name: TEST_WORKSPACE_NAME }],
    email_verified: true,
    name: 'Pessoa owner',
})}`;

describe('Segurança da api', () => {
    let app: NestExpressApplication;

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
            .overrideProvider(RATE_LIMIT)
            .useValue({ limit: 3, windowMs: 60_000 })
            .compile();
        app = moduleRef.createNestApplication<NestExpressApplication>({ rawBody: true });
        configureApp(app);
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

    it('JSON acima de 1mb responde 413 PAYLOAD_TOO_LARGE sem detalhe do body-parser', async () => {
        const res = await request(app.getHttpServer())
            .put('/api/v1/config/brand')
            .set('Authorization', token)
            .set('Content-Type', 'application/json')
            .send(JSON.stringify({ value: 'x'.repeat(1024 * 1024 + 10), version: 0 }))
            .expect(413);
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
});
