/**
 * Recusa migração destrutiva nova (RNF-015). Migração posterior à última aceita não pode ter
 * DROP TABLE, DROP COLUMN, TRUNCATE, DELETE FROM, ALTER COLUMN ... TYPE nem RENAME, salvo o
 * comando logo abaixo da linha `-- nodu:destrutiva-aprovada <motivo>`. Pasta de migração sem
 * `migration.sql` também é erro.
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

const APPROVAL = /^--[ \t]*nodu:destrutiva-aprovada[ \t]+\S/;
const APPROVED = '\u0001';

/**
 * Troca comentários por espaço (a linha de aprovação vira um marcador) e o conteúdo dos literais
 * `'...'` e `"..."` por um valor neutro, para que `--`, `/*` ou um comando dentro de literal não
 * contem. A linha de aprovação só vale se começar a linha.
 * @param {string} sql
 * @returns {string}
 */
function mask(sql) {
    let out = '';
    let i = 0;
    while (i < sql.length) {
        const c = sql[i];
        if (c === '-' && sql[i + 1] === '-') {
            const end = sql.indexOf('\n', i);
            const stop = end === -1 ? sql.length : end;
            const startsLine = /^[ \t]*$/.test(out.slice(out.lastIndexOf('\n') + 1));
            out += startsLine && APPROVAL.test(sql.slice(i, stop)) ? APPROVED : ' ';
            i = stop;
        } else if (c === '/' && sql[i + 1] === '*') {
            const end = sql.indexOf('*/', i + 2);
            out += ' ';
            i = end === -1 ? sql.length : end + 2;
        } else if (c === "'" || c === '"') {
            i += 1;
            while (i < sql.length) {
                if (sql[i] === c && sql[i + 1] === c) i += 2;
                else if (sql[i] === c) break;
                else i += 1;
            }
            i += 1;
            out += c === "'" ? "''" : '"x"';
        } else {
            out += c;
            i += 1;
        }
    }
    return out;
}

/**
 * @param {string} sql
 * @returns {string[]} comandos destrutivos encontrados, fora de comentários e de literais e sem
 * aprovação na linha logo acima do comando
 */
export function findDestructive(sql) {
    const found = new Set();
    for (const statement of mask(sql).split(';')) {
        const lead = statement.match(/^[\s\u0001]*/)?.[0] ?? '';
        if (lead.includes(APPROVED)) continue;
        for (const [name, re] of PATTERNS) if (re.test(statement)) found.add(name);
    }
    return PATTERNS.map(([name]) => name).filter(name => found.has(name));
}

/**
 * @param {string} dir pasta `prisma/migrations`
 * @param {string[]} accepted migrações aceitas, que não são conferidas
 * @returns {string[]} problemas encontrados, um por linha
 */
export function checkMigrationsDir(dir, accepted) {
    const found = [];
    const entries = readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isDirectory());
    for (const { name } of entries.sort((a, b) => a.name.localeCompare(b.name))) {
        if (accepted.includes(name)) continue;
        const file = join(dir, name, 'migration.sql');
        if (!existsSync(file)) {
            found.push(`${name}: migration.sql ausente`);
            continue;
        }
        for (const cmd of findDestructive(readFileSync(file, 'utf8'))) {
            found.push(`${name}/migration.sql: ${cmd}`);
        }
    }
    return found;
}

/** @param {string} [dir] pasta de migrações; por padrão `prisma/migrations` */
function main(dir = join(import.meta.dirname, '..', 'prisma', 'migrations')) {
    const found = checkMigrationsDir(dir, ACCEPTED_MIGRATIONS);
    if (found.length > 0) {
        console.error(
            'Migração com problema (destrutiva sem -- nodu:destrutiva-aprovada <motivo>, ou sem migration.sql):',
        );
        for (const line of found) console.error(`  ${line}`);
        process.exit(1);
    }
    console.log('Migrações ok.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv[2]);
