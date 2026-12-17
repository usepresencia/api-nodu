/**
 * Testes da checagem de migração destrutiva (RNF-015).
 *
 * @module scripts/check-migrations.spec
 * @author presencia.com.br
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ACCEPTED_MIGRATIONS, checkMigrationsDir, findDestructive } from './check-migrations.mjs';

describe('findDestructive', () => {
    it.each([
        ['DROP TABLE "x";', 'DROP TABLE'],
        ['ALTER TABLE "x" DROP COLUMN "y";', 'DROP COLUMN'],
        ['TRUNCATE "x";', 'TRUNCATE'],
        ['DELETE FROM "x";', 'DELETE FROM'],
        ['ALTER TABLE "x" ALTER COLUMN "y" TYPE TEXT;', 'ALTER COLUMN TYPE'],
        ['ALTER TABLE "x" ALTER COLUMN "y" SET DATA TYPE TEXT;', 'ALTER COLUMN TYPE'],
        ['ALTER TABLE "x" RENAME COLUMN "a" TO "b";', 'RENAME'],
        ['ALTER TABLE "x" RENAME TO "z";', 'RENAME'],
        ['ALTER TABLE "x" RENAME CONSTRAINT "a" TO "b";', 'RENAME'],
    ])('recusa %s', (sql, expected) => {
        expect(findDestructive(sql)).toEqual([expected]);
    });

    it('recusa em minúsculas e com quebra de linha', () => {
        expect(findDestructive('drop\n  table "x";')).toEqual(['DROP TABLE']);
        expect(findDestructive('alter table "x"\n alter column "y"\n type text;')).toEqual([
            'ALTER COLUMN TYPE',
        ]);
        expect(findDestructive('delete\nfrom "x";')).toEqual(['DELETE FROM']);
    });

    it('aceita comandos não destrutivos', () => {
        const sql = [
            'CREATE INDEX "i" ON "x"("y");',
            'ALTER TABLE "x" ADD COLUMN "z" TEXT;',
            'ALTER TABLE "x" ALTER COLUMN "y" SET DEFAULT 1;',
        ].join('\n');
        expect(findDestructive(sql)).toEqual([]);
    });

    it('aceita o comando com a linha de exceção', () => {
        const sql = '-- nodu:destrutiva-aprovada limpeza de legado\nDROP TABLE "x";';
        expect(findDestructive(sql)).toEqual([]);
    });

    it('recusa a linha de exceção sem motivo', () => {
        expect(findDestructive('-- nodu:destrutiva-aprovada\nDROP TABLE "x";')).toEqual([
            'DROP TABLE',
        ]);
    });

    it('isenta só o comando logo abaixo da linha; outro destrutivo no arquivo continua acusado', () => {
        const sql = [
            '-- nodu:destrutiva-aprovada limpeza de legado',
            'DROP TABLE "x";',
            'TRUNCATE "y";',
        ].join('\n');
        expect(findDestructive(sql)).toEqual(['TRUNCATE']);
        const reverse = 'DROP TABLE "x";\n-- nodu:destrutiva-aprovada ok\nTRUNCATE "y";';
        expect(findDestructive(reverse)).toEqual(['DROP TABLE']);
    });

    it('a exceção cobre o comando mesmo com comentário e linhas em branco entre os dois', () => {
        const sql = '-- nodu:destrutiva-aprovada ok\n\n-- explicação\nDROP TABLE "x";';
        expect(findDestructive(sql)).toEqual([]);
    });

    it('a linha de exceção dentro de literal não isenta nada', () => {
        expect(
            findDestructive(`SELECT '\n-- nodu:destrutiva-aprovada x\n';\nDROP TABLE "x";`),
        ).toEqual(['DROP TABLE']);
    });

    it('-- e /* dentro de literal de texto não viram comentário', () => {
        expect(findDestructive(`INSERT INTO "t" VALUES ('--');\nDROP TABLE "x";`)).toEqual([
            'DROP TABLE',
        ]);
        expect(findDestructive(`INSERT INTO "t" VALUES ('/*');\nDROP TABLE "x";\n-- */`)).toEqual([
            'DROP TABLE',
        ]);
        expect(findDestructive(`INSERT INTO "t" VALUES ('a''--b');\nTRUNCATE "x";`)).toEqual([
            'TRUNCATE',
        ]);
        expect(findDestructive('CREATE TABLE "a--b" ("c" INT);\nTRUNCATE "x";')).toEqual([
            'TRUNCATE',
        ]);
    });

    it('comando destrutivo dentro de literal não é acusado', () => {
        expect(findDestructive(`COMMENT ON TABLE "t" IS 'faz DROP TABLE x; e RENAME';`)).toEqual(
            [],
        );
        expect(findDestructive(`INSERT INTO "t" VALUES ('it''s a DELETE FROM x');`)).toEqual([]);
        expect(findDestructive('CREATE TABLE "drop table" ("c" INT);')).toEqual([]);
    });

    it('ignora o comando dentro de comentário', () => {
        expect(findDestructive('-- DROP TABLE "x";\n/* TRUNCATE "x"; */\nSELECT 1;')).toEqual([]);
    });
});

describe('checkMigrationsDir', () => {
    let dir: string;
    const write = (name: string, sql?: string) => {
        mkdirSync(join(dir, name));
        if (sql !== undefined) writeFileSync(join(dir, name, 'migration.sql'), sql);
    };

    beforeEach(() => {
        dir = mkdtempSync(join(tmpdir(), 'migrations-'));
    });
    afterEach(() => {
        rmSync(dir, { recursive: true, force: true });
    });

    it('pula as aceitas e acusa a destrutiva com arquivo e comando', () => {
        write('001_antiga', 'DROP TABLE "x";');
        write('002_nova', 'ALTER TABLE "x" DROP COLUMN "y";');
        writeFileSync(join(dir, 'migration_lock.toml'), 'provider = "postgresql"');
        expect(checkMigrationsDir(dir, ['001_antiga'])).toEqual([
            '002_nova/migration.sql: DROP COLUMN',
        ]);
    });

    it('migração aditiva passa', () => {
        write('002_nova', 'CREATE INDEX "i" ON "x"("y");');
        expect(checkMigrationsDir(dir, [])).toEqual([]);
    });

    it('pasta sem migration.sql é acusada', () => {
        write('002_vazia');
        expect(checkMigrationsDir(dir, [])).toEqual(['002_vazia: migration.sql ausente']);
    });
});

describe('main', () => {
    it('sai com 1 numa pasta com migração destrutiva', () => {
        const dir = mkdtempSync(join(tmpdir(), 'migrations-'));
        try {
            mkdirSync(join(dir, '002_nova'));
            writeFileSync(join(dir, '002_nova', 'migration.sql'), 'TRUNCATE "x";');
            const result = spawnSync(process.execPath, ['scripts/check-migrations.mjs', dir], {
                encoding: 'utf8',
            });
            expect(result.status).toBe(1);
            expect(result.stderr).toContain('002_nova/migration.sql: TRUNCATE');
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });
});

describe('migrações aceitas', () => {
    it('terminam em 20261221120000_padrao_das_regras_de_prazo e existem no repositório', () => {
        const pastas = readdirSync('prisma/migrations');
        expect(ACCEPTED_MIGRATIONS).toHaveLength(10);
        expect(ACCEPTED_MIGRATIONS.at(-1)).toBe('20261221120000_padrao_das_regras_de_prazo');
        for (const nome of ACCEPTED_MIGRATIONS) expect(pastas).toContain(nome);
    });
});
