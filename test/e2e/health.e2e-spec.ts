/**
 * Teste e2e da rota de saúde contra o banco real.
 *
 * @module health.e2e-spec
 * @author presencia.com.br
 */
import { CORRELATION_HEADER } from '@/presentation/common/correlation-id.js';
import request from 'supertest';
import { startApp, type StartedApp } from './support/app.js';

describe('GET /api/v1/health', () => {
    let app: StartedApp['app'];

    beforeAll(async () => {
        ({ app } = await startApp());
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
