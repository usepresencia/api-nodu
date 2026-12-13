/**
 * Testes da validação das variáveis de ambiente.
 *
 * @module parse-env.spec
 * @author presencia.com.br
 */
import { parseEnv } from '@/config/parse-env.js';

const VALID = {
    DATABASE_URL: 'postgresql://nodu:nodu@localhost:5432/nodu',
    AUTH_ISSUER: 'https://auth.web.presencia.com.br',
};

describe('parseEnv', () => {
    it('aplica os valores padrão', () => {
        expect(parseEnv(VALID)).toMatchObject({
            NODE_ENV: 'development',
            PORT: 3333,
            PG_POOL_MAX: 10,
        });
    });

    it('converte números vindos como texto', () => {
        expect(parseEnv({ ...VALID, PORT: '8080', PG_POOL_MAX: '5' })).toMatchObject({
            PORT: 8080,
            PG_POOL_MAX: 5,
        });
    });

    it('recusa o ambiente sem DATABASE_URL, citando a variável', () => {
        expect(() => parseEnv({})).toThrow(/Ambiente inválido: DATABASE_URL/);
    });

    it('recusa o ambiente sem AUTH_ISSUER válido', () => {
        expect(() => parseEnv({ ...VALID, AUTH_ISSUER: 'não é url' })).toThrow(/AUTH_ISSUER/);
    });

    it('recusa NODE_ENV desconhecido', () => {
        expect(() => parseEnv({ ...VALID, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
    });
});
