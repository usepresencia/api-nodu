/**
 * Teste de integração de unit-of-work com o PostgreSQL.
 *
 * @module unit-of-work.e2e-spec
 * @author presencia.com.br
 */
import { VersionPrismaRepository } from '@/infrastructure/persistence/version.prisma.repository.js';
import { seedProductFixtures, seedRuleFixtures } from '@test/support/seed-catalog-fixtures.js';

import { AppModule } from '@/app.module.js';
import type { CompanyHoliday } from '@/domain/holidays/company-holiday.js';
import {
    DEADLINE_RULE_REPOSITORY,
    type IDeadlineRuleRepository,
} from '@/domain/repositories/deadline-rule.repository.interface.js';
import {
    type IProductRepository,
    PRODUCT_REPOSITORY,
} from '@/domain/repositories/product.repository.interface.js';
import {
    type ISettingRepository,
    SETTING_REPOSITORY,
} from '@/domain/repositories/setting.repository.interface.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { type IVersionRepository } from '@/domain/repositories/version.repository.interface.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Test, type TestingModule } from '@nestjs/testing';
import { WS } from '@test/support/workspaces.js';
import { randomUUID } from 'node:crypto';
import { resetDatabase } from './support/database.js';

const ACTOR = randomUUID();
const now = new Date('2026-12-17T12:00:00.000Z');

const holiday = (date: string, name: string): CompanyHoliday => ({
    id: randomUUID(),
    date,
    name,
    archivedAt: null,
    createdAt: now,
});

/** Comandos de uma migração depois do marcador, um por vez. */

describe('repositórios de configurações', () => {
    let moduleRef: TestingModule;
    let prisma: PrismaService;
    let settings: ISettingRepository;
    let versions: IVersionRepository;
    let products: IProductRepository;
    let rules: IDeadlineRuleRepository;
    let unitOfWork: IUnitOfWork;

    beforeAll(async () => {
        moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        await moduleRef.init();
        prisma = moduleRef.get(PrismaService);
        settings = moduleRef.get(SETTING_REPOSITORY);
        versions = new VersionPrismaRepository(prisma);
        products = moduleRef.get(PRODUCT_REPOSITORY);
        rules = moduleRef.get(DEADLINE_RULE_REPOSITORY);
        unitOfWork = moduleRef.get(UNIT_OF_WORK);
    });

    beforeEach(async () => {
        await resetDatabase(prisma);
    });

    afterAll(async () => {
        await moduleRef.close();
    });

    it('a unidade de trabalho entrega os repositórios novos na mesma transação', async () => {
        await expect(
            unitOfWork.run(async repos => {
                await seedProductFixtures(repos.products, WS, repos.productMethods);
                await seedRuleFixtures(repos.deadlineRules, WS);
                await repos.holidays.insert(WS, holiday('2026-01-20', 'São Sebastião'));
                await repos.versions.append(WS, 'config:brand', {
                    version: 1,
                    value: {},
                    restoredFrom: null,
                    createdBy: ACTOR,
                    createdAt: now,
                });
                await repos.settings.upsert(WS, {
                    key: 'brand',
                    value: {},
                    version: 1,
                    updatedAt: now,
                    updatedBy: ACTOR,
                });
                throw new Error('desfaz');
            }),
        ).rejects.toThrow('desfaz');

        expect(await products.list(WS)).toEqual([]);
        expect(await rules.list(WS, { archived: false })).toEqual([]);
        expect(await versions.latest(WS, 'config:brand')).toBe(0);
        expect(await settings.find(WS, 'brand')).toBeNull();
    });
});
