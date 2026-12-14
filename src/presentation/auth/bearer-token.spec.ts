/**
 * Testes da extração do token do cabeçalho Authorization.
 *
 * @module bearer-token.spec
 * @author presencia.com.br
 */
import { extractBearerToken } from '@/infrastructure/auth/bearer-token.js';
import { UnauthorizedException } from '@nestjs/common';

describe('extractBearerToken', () => {
    it('devolve o token sem o prefixo', () => {
        expect(extractBearerToken('Bearer abc.def')).toBe('abc.def');
    });

    it.each([[undefined], [''], ['Basic xyz'], ['Bearer '], ['Bearer    ']])(
        'recusa cabeçalho %j',
        header => {
            expect(() => extractBearerToken(header)).toThrow(UnauthorizedException);
        },
    );
});
