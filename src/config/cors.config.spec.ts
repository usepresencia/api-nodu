/**
 * Testes das opções de CORS.
 *
 * @module cors.config.spec
 * @author presencia.com.br
 */
import { buildCorsOptions, parseCorsOrigins } from '@/config/cors.config.js';

describe('parseCorsOrigins', () => {
    it.each([[undefined], [''], ['  '], [' , ,']])('devolve lista vazia para %j', raw => {
        expect(parseCorsOrigins(raw)).toEqual([]);
    });

    it('separa por vírgula, apara espaços e descarta itens vazios', () => {
        expect(parseCorsOrigins('http://a.com, http://b.com ,,')).toEqual([
            'http://a.com',
            'http://b.com',
        ]);
    });
});

describe('buildCorsOptions', () => {
    it('bloqueia qualquer origem quando a lista é vazia', () => {
        expect(buildCorsOptions([], []).origin).toBe(false);
    });

    it('libera as origens configuradas e expõe os cabeçalhos informados', () => {
        const options = buildCorsOptions(['http://a.com'], ['x-correlation-id']);
        expect(options.origin).toEqual(['http://a.com']);
        expect(options.credentials).toBe(true);
        expect(options.exposedHeaders).toEqual(['x-correlation-id']);
    });
});
