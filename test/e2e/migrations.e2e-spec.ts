/**
 * Teste de integração de migrations com o PostgreSQL.
 *
 * @module migrations.e2e-spec
 * @author presencia.com.br
 */

import { AppModule } from '@/app.module.js';
import {
    DEADLINE_RULE_REPOSITORY,
    type IDeadlineRuleRepository,
} from '@/domain/repositories/deadline-rule.repository.interface.js';
import {
    type IProductRepository,
    PRODUCT_REPOSITORY,
} from '@/domain/repositories/product.repository.interface.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Test, type TestingModule } from '@nestjs/testing';
import { OTHER_WS, WS } from '@test/support/workspaces.js';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resetDatabase } from './support/database.js';

/** Comandos de uma migração depois do marcador, um por vez. */
const migrationStatements = (migration: string, marker: RegExp): string[] =>
    readFileSync(`prisma/migrations/${migration}/migration.sql`, 'utf8')
        .split(marker)[1]
        .split(/;\s*\n/)
        .map(sql => sql.replace(/--.*$/gm, '').trim())
        .filter(sql => sql !== '');

describe('repositórios de configurações', () => {
    let moduleRef: TestingModule;
    let prisma: PrismaService;
    let products: IProductRepository;
    let rules: IDeadlineRuleRepository;

    beforeAll(async () => {
        moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        await moduleRef.init();
        prisma = moduleRef.get(PrismaService);
        products = moduleRef.get(PRODUCT_REPOSITORY);
        rules = moduleRef.get(DEADLINE_RULE_REPOSITORY);
    });

    beforeEach(async () => {
        await resetDatabase(prisma);
    });

    afterAll(async () => {
        await moduleRef.close();
    });

    it('a semente das migrações, com o padrão preenchido, produz o mesmo que seedDefaults', async () => {
        await prisma.profile.create({
            data: { id: randomUUID(), workspaceId: OTHER_WS, email: 'a@x.com', name: 'Ana' },
        });
        const statements = [
            ...migrationStatements('20261220120000_configuracoes_calendario', /^-- Sementes.*$/m),
            ...migrationStatements(
                '20261221120000_padrao_das_regras_de_prazo',
                /^-- Preenchimento.*$/m,
            ),
        ];
        await prisma.$executeRawUnsafe(
            'ALTER TABLE "deadline_rules" ALTER COLUMN "default_value" DROP NOT NULL',
        );
        try {
            for (const sql of statements) await prisma.$executeRawUnsafe(sql);
        } finally {
            await prisma.$executeRawUnsafe(
                'DELETE FROM "deadline_rules" WHERE "default_value" IS NULL',
            );
            await prisma.$executeRawUnsafe(
                'ALTER TABLE "deadline_rules" ALTER COLUMN "default_value" SET NOT NULL',
            );
        }
        await products.seedDefaults(WS);
        await rules.seedDefaults(WS);

        const strip = <T extends { id: string }>(rows: T[]) =>
            rows.map(({ id: _id, ...rest }) => ({ ...rest, createdAt: undefined }));
        expect(strip(await products.list(OTHER_WS))).toEqual(strip(await products.list(WS)));
        expect(strip(await rules.list(OTHER_WS, { archived: false }))).toEqual(
            strip(await rules.list(WS, { archived: false })),
        );
        expect(await products.list(OTHER_WS)).toHaveLength(9);
    });
});
