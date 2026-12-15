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
    FIREBASE_PROJECT_ID: 'demo-nodu',
    NODU_WORKSPACE_ID: 'agencia',
    NODU_WORKSPACE_NAME: 'Presencia',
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

    it('recusa o ambiente sem DATABASE_URL, citando a variável', () => {
        expect(() => parseEnv({})).toThrow(/Ambiente inválido: DATABASE_URL/);
    });

    it('mantém o FIRESTORE_EMULATOR_HOST para o Admin SDK achar o emulador', () => {
        expect(parseEnv({ ...VALID, FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080' })).toMatchObject({
            FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080',
        });
    });

    it('recusa o emulador do Firestore em produção', () => {
        expect(() =>
            parseEnv({
                ...VALID,
                NODE_ENV: 'production',
                FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080',
            }),
        ).toThrow(/FIRESTORE_EMULATOR_HOST/);
    });

    it('recusa o ambiente sem AUTH_ISSUER válido', () => {
        expect(() => parseEnv({ ...VALID, AUTH_ISSUER: 'não é url' })).toThrow(/AUTH_ISSUER/);
    });

    it('converte as quebras de linha da chave privada do Firebase', () => {
        const env = parseEnv({
            ...VALID,
            FIREBASE_CLIENT_EMAIL: 'svc@demo.iam.gserviceaccount.com',
            FIREBASE_PRIVATE_KEY: 'linha1\\nlinha2',
        });
        expect(env.FIREBASE_PRIVATE_KEY).toBe('linha1\nlinha2');
    });

    it('exige o e-mail e a chave da conta de serviço juntos', () => {
        expect(() => parseEnv({ ...VALID, FIREBASE_PRIVATE_KEY: 'chave' })).toThrow(
            /FIREBASE_CLIENT_EMAIL/,
        );
    });

    it('recusa id de workspace com caracteres inválidos', () => {
        expect(() => parseEnv({ ...VALID, NODU_WORKSPACE_ID: 'a/b' })).toThrow(/NODU_WORKSPACE_ID/);
    });

    it('recusa NODE_ENV desconhecido', () => {
        expect(() => parseEnv({ ...VALID, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
    });
});
