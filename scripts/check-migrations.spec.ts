/**
 * Testes da checagem de migração destrutiva (RNF-015).
 *
 * @module scripts/check-migrations.spec
 * @author presencia.com.br
 */
import { readdirSync } from 'node:fs';
import { ACCEPTED_MIGRATIONS, findDestructive } from './check-migrations.mjs';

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

    it('ignora o comando dentro de comentário', () => {
        expect(findDestructive('-- DROP TABLE "x";\n/* TRUNCATE "x"; */\nSELECT 1;')).toEqual([]);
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
