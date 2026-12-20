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
        expect(entry5xx).toMatchObject({ name: 'TypeError' });
        expect(entry5xx.stack).toEqual(expect.stringContaining('at '));
        expect(errorLogEntry({ ...base, error })).not.toHaveProperty('stack');
    });

    it('em 5xx a pilha não repete a mensagem do erro, nem de várias linhas', () => {
        const error = new Error('senha=hunter2\ntoken=abc.def');
        const entry = errorLogEntry({ ...base, status: 500, code: 'INTERNAL_ERROR', error });
        const line = JSON.stringify(entry);
        expect(line).not.toContain('hunter2');
        expect(line).not.toContain('abc.def');
        expect(entry.name).toBe('Error');
        expect(String(entry.stack)).toMatch(/^\s*at /);
    });

    it('em 5xx com exceção que não é Error registra só o tipo, nunca o valor', () => {
        const entry = errorLogEntry({
            ...base,
            status: 500,
            code: 'INTERNAL_ERROR',
            error: 'senha=hunter2',
        });
        expect(entry).toMatchObject({ errorType: 'string' });
        expect(JSON.stringify(entry)).not.toContain('hunter2');
        expect(entry).not.toHaveProperty('stack');
        expect(errorLogEntry({ ...base, status: 500, error: { a: 1 } })).toMatchObject({
            errorType: 'object',
        });
        expect(errorLogEntry({ ...base, status: 500 })).not.toHaveProperty('errorType');
        expect(errorLogEntry({ ...base, error: 'x' })).not.toHaveProperty('errorType');
    });

    it('a linha "  at segredo" dentro da mensagem não vira frame', () => {
        const error = new Error('primeira\n  at segredo\nterceira');
        const entry = errorLogEntry({ ...base, status: 500, error });
        const stack = String(entry.stack);
        expect(stack).not.toContain('segredo');
        expect(stack).not.toContain('terceira');
        expect(stack).toMatch(/^\s+at /);
    });

    it('sem mensagem corta o cabeçalho só com o nome', () => {
        const error = new Error('');
        const entry = errorLogEntry({ ...base, status: 500, error });
        expect(String(entry.stack)).toMatch(/^\s+at /);
    });

    it('sem o cabeçalho esperado na pilha cai no corte pelo primeiro frame', () => {
        const error = new Error('x');
        error.stack = 'Outro texto\n    at a (b.js:1:1)';
        const entry = errorLogEntry({ ...base, status: 500, error });
        expect(entry.stack).toBe('    at a (b.js:1:1)');
    });

    it('mensagem alterada depois da criação não vaza o trecho que sobra da pilha', () => {
        const error = new Error('abc');
        error.stack = 'Error: abc segredo\n    at a (b.js:1:1)';
        const entry = errorLogEntry({ ...base, status: 500, error });
        expect(String(entry.stack)).not.toContain('segredo');
        expect(String(entry.stack)).toMatch(/^\s+at /);
    });
});
