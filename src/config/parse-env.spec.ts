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
    ACCESS_WEBHOOK_SECRET: 'w'.repeat(32),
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

    it('recusa ACCESS_WEBHOOK_SECRET com menos de 32 caracteres', () => {
        expect(() => parseEnv({ ...VALID, ACCESS_WEBHOOK_SECRET: 'w'.repeat(31) })).toThrow(
            /ACCESS_WEBHOOK_SECRET/,
        );
    });

    it('ACCESS_WEBHOOK_SECRET_PREVIOUS é opcional, vazio vale como ausente e curto é recusado', () => {
        expect(parseEnv(VALID).ACCESS_WEBHOOK_SECRET_PREVIOUS).toBeUndefined();
        expect(
            parseEnv({ ...VALID, ACCESS_WEBHOOK_SECRET_PREVIOUS: '' })
                .ACCESS_WEBHOOK_SECRET_PREVIOUS,
        ).toBeUndefined();
        expect(
            parseEnv({ ...VALID, ACCESS_WEBHOOK_SECRET_PREVIOUS: 'p'.repeat(32) })
                .ACCESS_WEBHOOK_SECRET_PREVIOUS,
        ).toBe('p'.repeat(32));
        expect(() =>
            parseEnv({ ...VALID, ACCESS_WEBHOOK_SECRET_PREVIOUS: 'p'.repeat(31) }),
        ).toThrow(/ACCESS_WEBHOOK_SECRET_PREVIOUS/);
    });

    it('recusa o ambiente sem DATABASE_URL, citando a variável', () => {
        expect(() => parseEnv({})).toThrow(/Ambiente inválido: DATABASE_URL/);
    });

    it('recusa o ambiente sem AUTH_ISSUER válido', () => {
        expect(() => parseEnv({ ...VALID, AUTH_ISSUER: 'não é url' })).toThrow(/AUTH_ISSUER/);
    });

    it('a empresa vem do token: NODU_WORKSPACE_ID e NODU_WORKSPACE_NAME não fazem parte do ambiente', () => {
        const env = parseEnv({
            ...VALID,
            NODU_WORKSPACE_ID: '5b0c1f4e-6a53-4f0b-9d0e-3c2a7e8d1a01',
            NODU_WORKSPACE_NAME: 'Empresa',
        });
        expect(env).not.toHaveProperty('NODU_WORKSPACE_ID');
        expect(env).not.toHaveProperty('NODU_WORKSPACE_NAME');
    });

    it('recusa NODE_ENV desconhecido', () => {
        expect(() => parseEnv({ ...VALID, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
    });
});
