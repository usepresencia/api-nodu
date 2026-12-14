/**
 * Testes do resumo de erro para o log.
 *
 * @module describe-error.spec
 * @author presencia.com.br
 */
import { describeError } from '@/domain/errors/describe-error.js';

describe('describeError', () => {
    it('devolve o nome do erro, com o código quando há', () => {
        expect(describeError(new TypeError('ana@x.com'))).toBe('TypeError');
        expect(describeError(Object.assign(new Error('x'), { code: 'auth/boom' }))).toBe(
            'Error (auth/boom)',
        );
    });

    it('valor que não é Error vira o tipo, sem undefined', () => {
        expect(describeError('texto com ana@x.com')).toBe('string');
        expect(describeError(null)).toBe('object');
        expect(describeError(undefined)).toBe('undefined');
    });
});
