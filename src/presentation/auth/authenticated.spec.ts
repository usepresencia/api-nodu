/**
 * Testes do acesso aos dados que o guard grava na requisição.
 *
 * @module authenticated.spec
 * @author presencia.com.br
 */
import { authenticated } from '@/presentation/auth/authenticated.js';

describe('authenticated', () => {
    it('devolve o valor gravado pelo guard', () => {
        expect(authenticated({ id: 'x' })).toEqual({ id: 'x' });
    });

    it('lança erro de programação quando o guard não rodou', () => {
        expect(() => authenticated(undefined)).toThrow(
            'Rota sem autenticação: o guard não gravou os dados na requisição.',
        );
    });
});
