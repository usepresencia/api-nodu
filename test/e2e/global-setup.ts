/**
 * Cria o banco dos testes e2e antes da rodada e o apaga no fim, mesmo se ela falhar.
 *
 * @module global-setup
 * @author presencia.com.br
 */
import { execFileSync } from 'node:child_process';
import { Client } from 'pg';
import { e2eDatabaseUrl } from './support/e2e-database.js';

/** Roda um comando no banco `postgres` do mesmo servidor (não dá para apagar o banco conectado). */
async function onServer(url: URL, sql: string): Promise<void> {
    const admin = new URL(url);
    admin.pathname = '/postgres';
    admin.search = '';
    const client = new Client({ connectionString: admin.toString() });
    await client.connect();
    try {
        await client.query(sql);
    } finally {
        await client.end();
    }
}

const drop = (url: URL) =>
    onServer(url, `DROP DATABASE IF EXISTS "${url.pathname.slice(1)}" WITH (FORCE)`);

/** Apaga o que sobrou de uma rodada interrompida, cria o banco e aplica as migrações. */
export default async function setup(): Promise<() => Promise<void>> {
    const url = e2eDatabaseUrl();
    await drop(url);
    await onServer(url, `CREATE DATABASE "${url.pathname.slice(1)}"`);
    execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
        env: { ...process.env, DATABASE_URL: url.toString() },
        stdio: 'ignore',
    });
    return () => drop(url);
}
