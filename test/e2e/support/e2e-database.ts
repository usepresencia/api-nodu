/**
 * Endereço do banco dos testes e2e, só dele: nunca vem do `DATABASE_URL`, para um shell apontado
 * para outro banco não ter as tabelas esvaziadas.
 *
 * @module e2e-database
 * @author presencia.com.br
 */

const DEFAULT_URL = 'postgresql://nodu:nodu@localhost:5432/nodu_e2e?schema=public';

/**
 * Banco dos e2e (`E2E_DATABASE_URL`, ou o `nodu_e2e` do Postgres do docker compose).
 *
 * @throws Error se o nome do banco não terminar em `_e2e`: o teste cria e apaga esse banco
 */
export function e2eDatabaseUrl(): URL {
    const url = new URL(process.env.E2E_DATABASE_URL || DEFAULT_URL);
    const name = url.pathname.slice(1);
    if (!/^[a-z0-9_]+_e2e$/.test(name)) {
        throw new Error(
            `E2E_DATABASE_URL precisa apontar para um banco terminado em _e2e (veio "${name}"): os e2e criam e apagam esse banco.`,
        );
    }
    return url;
}
