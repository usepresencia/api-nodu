/**
 * Recusa migração destrutiva nova (RNF-015). Migração posterior à última aceita não pode ter
 * DROP TABLE, DROP COLUMN, TRUNCATE, DELETE FROM, ALTER COLUMN ... TYPE nem RENAME, salvo a
 * linha `-- nodu:destrutiva-aprovada <motivo>` no próprio SQL.
 *
 * @module scripts/check-migrations
 * @author presencia.com.br
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ACCEPTED_MIGRATIONS = [
    '20261213204319_profiles',
    '20261214053000_profile_firebase_uid',
    '20261214223527_usuarios_auditoria_acessos',
    '20261215060000_role_admin_para_owner',
    '20261215120000_access_events',
    '20261217120000_workspace_por_registro',
    '20261218120000_acesso_por_empresa',
    '20261219120000_indice_prune_eventos',
    '20261220120000_configuracoes_calendario',
    '20261221120000_padrao_das_regras_de_prazo',
];

const PATTERNS = [
    ['DROP TABLE', /\bDROP\s+TABLE\b/i],
    ['DROP COLUMN', /\bDROP\s+COLUMN\b/i],
    ['TRUNCATE', /\bTRUNCATE\b/i],
    ['DELETE FROM', /\bDELETE\s+FROM\b/i],
    ['ALTER COLUMN TYPE', /\bALTER\s+COLUMN\s+(?:"[^"]+"|\w+)\s+(?:SET\s+DATA\s+)?TYPE\b/i],
    ['RENAME', /\bRENAME\b/i],
];

const APPROVAL = /^[ \t]*--[ \t]*nodu:destrutiva-aprovada[ \t]+\S/m;

/**
 * @param {string} sql
 * @returns {string[]} comandos destrutivos encontrados, fora de comentários
 */
export function findDestructive(sql) {
    if (APPROVAL.test(sql)) return [];
    const code = sql.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\n]*/g, ' ');
    return PATTERNS.filter(([, re]) => re.test(code)).map(([name]) => name);
}

function main() {
    const dir = join(import.meta.dirname, '..', 'prisma', 'migrations');
    const found = [];
    for (const name of readdirSync(dir).sort()) {
        if (ACCEPTED_MIGRATIONS.includes(name)) continue;
        const file = join(dir, name, 'migration.sql');
        if (!existsSync(file)) continue;
        for (const cmd of findDestructive(readFileSync(file, 'utf8'))) {
            found.push(`${name}/migration.sql: ${cmd}`);
        }
    }
    if (found.length > 0) {
        console.error('Migração destrutiva sem aprovação (-- nodu:destrutiva-aprovada <motivo>):');
        for (const line of found) console.error(`  ${line}`);
        process.exit(1);
    }
    console.log('Migrações ok.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
