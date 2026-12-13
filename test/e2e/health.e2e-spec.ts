/**
 * Teste e2e da rota de saúde contra o banco real.
 *
 * @module health.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { configureApp } from '@/app.setup.js';
import { CORRELATION_HEADER } from '@/infrastructure/logging/correlation-id.js';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { clearEmulators } from '@test/e2e/support/firebase-emulator.js';
import request from 'supertest';

describe('GET /api/v1/health', () => {
    let app: NestExpressApplication;

    beforeAll(async () => {
        await clearEmulators();
        const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        app = moduleRef.createNestApplication<NestExpressApplication>();
        configureApp(app);
        await app.init();
    });

    afterAll(async () => {
        await app.close();
    });

    it('responde ok depois de consultar o banco e devolve o id de correlação', async () => {
        const response = await request(app.getHttpServer()).get('/api/v1/health').expect(200);

        expect(response.body).toEqual({ status: 'ok' });
        expect(response.headers[CORRELATION_HEADER]).toBeTruthy();
    });
});
