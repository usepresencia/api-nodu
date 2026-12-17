/**
 * Testes da entrada de log de erro de requisição.
 *
 * @module request-log.spec
 * @author presencia.com.br
 */
import { errorLogEntry } from '@/presentation/common/request-log.js';

const base = {
    correlationId: 'corr-1234',
    method: 'POST',
    route: '/api/v1/clients?token=segredo&q=1',
    status: 400,
    code: 'VALIDATION_ERROR',
};

describe('errorLogEntry', () => {
    it('traz correlationId, método, rota sem query string, status e código', () => {
        expect(errorLogEntry(base)).toEqual({
            correlationId: 'corr-1234',
            method: 'POST',
            route: '/api/v1/clients',
            status: 400,
            code: 'VALIDATION_ERROR',
        });
    });

    it('não carrega authorization, cookie nem corpo mesmo quando o pedido os tinha', () => {
        const request = {
            ...base,
            headers: { authorization: 'Bearer abc.def', cookie: 'sid=xyz' },
            body: { password: 'hunter2' },
        };
        const line = JSON.stringify(errorLogEntry(request));
        for (const secret of ['abc.def', 'sid=xyz', 'hunter2', 'segredo', 'authorization']) {
            expect(line).not.toContain(secret);
        }
    });

    it('em 5xx acrescenta name e stack do erro; em 4xx não', () => {
        const error = new TypeError('falha interna');
        const entry5xx = errorLogEntry({ ...base, status: 500, code: 'INTERNAL_ERROR', error });
        expect(entry5xx).toMatchObject({ name: 'TypeError', stack: error.stack });
        expect(errorLogEntry({ ...base, error })).not.toHaveProperty('stack');
    });
});
