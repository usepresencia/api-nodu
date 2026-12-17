/**
 * Teste e2e dos cabeçalhos de segurança e do limite de corpo.
 *
 * @module security.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { configureApp } from '@/app.setup.js';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { TEST_WORKSPACE_ID, TEST_WORKSPACE_NAME } from './support/memberships.js';
import { testIssuer } from './support/test-issuer.js';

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
        const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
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
});
