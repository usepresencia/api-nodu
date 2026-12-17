/**
 * Teste de integração dos repositórios de configurações, versões, produtos, feriados e regras de
 * prazo com o PostgreSQL.
 *
 * @module settings-repositories.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { DEADLINE_EVENTS } from '@/domain/deadline-rules/deadline-events.js';
import type { DeadlineRule } from '@/domain/deadline-rules/deadline-rule.js';
import type { CompanyHoliday } from '@/domain/holidays/company-holiday.js';
import { PRODUCT_CATALOG } from '@/domain/products/product-catalog.js';
import {
    DEADLINE_RULE_REPOSITORY,
    type IDeadlineRuleRepository,
} from '@/domain/repositories/deadline-rule.repository.interface.js';
import {
    HOLIDAY_REPOSITORY,
    type IHolidayRepository,
} from '@/domain/repositories/holiday.repository.interface.js';
import {
    type IProductRepository,
    PRODUCT_REPOSITORY,
} from '@/domain/repositories/product.repository.interface.js';
import {
    type ISettingRepository,
    SETTING_REPOSITORY,
} from '@/domain/repositories/setting.repository.interface.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import {
    type IVersionRepository,
    VERSION_REPOSITORY,
} from '@/domain/repositories/version.repository.interface.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Test, type TestingModule } from '@nestjs/testing';
import { OTHER_WS, WS } from '@test/support/workspaces.js';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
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

const rule = (name: string): DeadlineRule => {
    const value = { name, offset: 3, unit: 'business_days', role: 'sales', active: true } as const;
    return {
        ...value,
        id: randomUUID(),
        event: 'handoff_new',
        version: 0,
        archivedAt: null,
        createdAt: now,
        defaultValue: value,
    };
};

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
    let settings: ISettingRepository;
    let versions: IVersionRepository;
    let products: IProductRepository;
    let holidays: IHolidayRepository;
    let rules: IDeadlineRuleRepository;
    let unitOfWork: IUnitOfWork;

    beforeAll(async () => {
        moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        await moduleRef.init();
        prisma = moduleRef.get(PrismaService);
        settings = moduleRef.get(SETTING_REPOSITORY);
        versions = moduleRef.get(VERSION_REPOSITORY);
        products = moduleRef.get(PRODUCT_REPOSITORY);
        holidays = moduleRef.get(HOLIDAY_REPOSITORY);
        rules = moduleRef.get(DEADLINE_RULE_REPOSITORY);
        unitOfWork = moduleRef.get(UNIT_OF_WORK);
    });

    beforeEach(async () => {
        await resetDatabase(prisma);
    });

    afterAll(async () => {
        await moduleRef.close();
    });

    describe('configurações', () => {
        it('grava, atualiza e lê a chave só na empresa', async () => {
            const row = {
                key: 'brand' as const,
                value: { agency: 'Presencia', contact: '' },
                version: 1,
                updatedAt: now,
                updatedBy: ACTOR,
            };
            await settings.upsert(WS, row);
            await settings.upsert(WS, {
                ...row,
                value: { agency: 'Nova', contact: 'Ana' },
                version: 2,
            });

            expect(await settings.find(WS, 'brand')).toEqual({
                ...row,
                value: { agency: 'Nova', contact: 'Ana' },
                version: 2,
            });
            expect(await settings.find(OTHER_WS, 'brand')).toBeNull();
        });

        it('volta ao padrão gravando valor nulo, sem apagar a linha', async () => {
            const row = {
                key: 'brand' as const,
                value: { agency: 'Presencia', contact: '' },
                version: 1,
                updatedAt: now,
                updatedBy: ACTOR,
            };
            await settings.upsert(WS, row);
            await settings.upsert(WS, { ...row, value: null, version: 2 });

            expect(await settings.find(WS, 'brand')).toEqual({ ...row, value: null, version: 2 });
            expect(await settings.find(OTHER_WS, 'brand')).toBeNull();
        });
    });

    describe('versões', () => {
        it('sem linhas a última versão é 0', async () => {
            expect(await versions.latest(WS, 'config:brand')).toBe(0);
        });

        it('acrescenta, lista da mais nova para a mais antiga e isola a empresa', async () => {
            await versions.append(WS, 'config:brand', {
                version: 1,
                value: { agency: 'A', contact: '' },
                restoredFrom: null,
                createdBy: ACTOR,
                createdAt: now,
            });
            await versions.append(WS, 'config:brand', {
                version: 2,
                value: null,
                restoredFrom: 0,
                createdBy: ACTOR,
                createdAt: now,
            });

            expect(await versions.latest(WS, 'config:brand')).toBe(2);
            expect((await versions.list(WS, 'config:brand')).map(v => v.version)).toEqual([2, 1]);
            expect((await versions.list(WS, 'config:brand'))[0]).toEqual({
                version: 2,
                value: null,
                restoredFrom: 0,
                createdBy: ACTOR,
                createdAt: now,
            });
            expect(await versions.latest(OTHER_WS, 'config:brand')).toBe(0);
            expect(await versions.list(OTHER_WS, 'config:brand')).toEqual([]);
            expect(await versions.find(WS, 'config:brand', 1)).toEqual({
                version: 1,
                value: { agency: 'A', contact: '' },
                restoredFrom: null,
                createdBy: ACTOR,
                createdAt: now,
            });
            expect(await versions.find(WS, 'config:brand', 3)).toBeNull();
            expect(await versions.find(OTHER_WS, 'config:brand', 1)).toBeNull();
        });

        it('a mesma versão do mesmo assunto gravada de novo responde CONFLICT, não erro cru', async () => {
            const record = {
                version: 1,
                value: 1,
                restoredFrom: null,
                createdBy: ACTOR,
                createdAt: now,
            };
            await versions.append(WS, 'product:visao', record);
            await expect(versions.append(WS, 'product:visao', record)).rejects.toMatchObject({
                code: 'CONFLICT',
                message:
                    'Alguém alterou isto enquanto você editava. Recarregue para ver a versão atual.',
            });
        });

        it('duas transações gravando a mesma versão: a segunda responde CONFLICT e é desfeita', async () => {
            const record = {
                version: 1,
                value: 'primeira',
                restoredFrom: null,
                createdBy: ACTOR,
                createdAt: now,
            };
            await unitOfWork.run(repos => repos.versions.append(WS, 'config:brand', record));
            await expect(
                unitOfWork.run(async repos => {
                    await repos.settings.upsert(WS, {
                        key: 'brand',
                        value: { agency: 'Segunda', contact: '' },
                        version: 1,
                        updatedBy: ACTOR,
                        updatedAt: now,
                    });
                    await repos.versions.append(WS, 'config:brand', {
                        ...record,
                        value: 'segunda',
                    });
                }),
            ).rejects.toMatchObject({ code: 'CONFLICT' });
            expect(await settings.find(WS, 'brand')).toBeNull();
            expect((await versions.list(WS, 'config:brand')).map(v => v.value)).toEqual([
                'primeira',
            ]);
        });
    });

    describe('produtos', () => {
        it('semeia duas vezes e fica com os 9 do catálogo, sem preço e em uso', async () => {
            await products.seedDefaults(WS);
            await products.seedDefaults(WS);

            const list = await products.list(WS);
            expect(list).toHaveLength(9);
            expect(list.map(p => p.code)).toEqual(PRODUCT_CATALOG.map(p => p.code));
            expect(list.every(p => p.priceCents === null && p.active && p.version === 0)).toBe(
                true,
            );
        });

        it('grava preço em centavos e em uso, e não enxerga produto de outra empresa', async () => {
            await products.seedDefaults(WS);
            const visao = (await products.findByCode(WS, 'visao'))!;
            await products.save(WS, {
                ...visao,
                priceCents: 99_999_999_999,
                active: false,
                version: 1,
            });

            expect(await products.findByCode(WS, 'visao')).toEqual({
                ...visao,
                priceCents: 99_999_999_999,
                active: false,
                version: 1,
            });
            expect(await products.findByCode(OTHER_WS, 'visao')).toBeNull();
            expect(await products.list(OTHER_WS)).toEqual([]);
        });

        it('recusa preço negativo gravado direto no banco', async () => {
            await products.seedDefaults(WS);
            await expect(
                prisma.$executeRaw`UPDATE products SET price_cents = -1 WHERE workspace_id = ${WS}::uuid AND code = 'visao'`,
            ).rejects.toThrow(/products_price_cents_check/);
        });
    });

    describe('feriados', () => {
        it('recusa dois feriados ativos na mesma data e aceita um arquivado e um ativo', async () => {
            const archived = holiday('2026-12-24', 'Véspera');
            await holidays.insert(WS, archived);
            await expect(holidays.insert(WS, holiday('2026-12-24', 'Outro'))).rejects.toThrow(
                'Já existe um feriado nesta data.',
            );

            await holidays.update(WS, archived.id, { archivedAt: now });
            const active = holiday('2026-12-24', 'Véspera de Natal');
            await holidays.insert(WS, active);

            expect(await holidays.findByDate(WS, '2026-12-24')).toEqual(active);
            expect(
                await holidays.list(WS, { from: '2026-01-01', to: '2026-12-31', archived: true }),
            ).toEqual([{ ...archived, archivedAt: now }]);
        });

        it('lista por intervalo e arquivamento, em ordem de data, só na empresa', async () => {
            const dec = holiday('2026-12-24', 'Véspera');
            const jan = holiday('2026-01-20', 'São Sebastião');
            const next = holiday('2027-01-20', 'São Sebastião');
            for (const h of [dec, jan, next]) await holidays.insert(WS, h);
            await holidays.update(WS, dec.id, { name: 'Véspera de Natal' });

            expect(
                await holidays.list(WS, { from: '2026-01-01', to: '2026-12-31', archived: false }),
            ).toEqual([jan, { ...dec, name: 'Véspera de Natal' }]);
            expect(await holidays.findById(WS, jan.id)).toEqual(jan);
            expect(await holidays.findById(OTHER_WS, jan.id)).toBeNull();
            expect(await holidays.findByDate(OTHER_WS, '2026-01-20')).toBeNull();
            expect(
                await holidays.list(OTHER_WS, {
                    from: '2026-01-01',
                    to: '2027-12-31',
                    archived: false,
                }),
            ).toEqual([]);
        });

        it('lock trava o feriado até o fim da transação: outra gravação espera', async () => {
            const h = holiday('2026-01-20', 'São Sebastião');
            await holidays.insert(WS, h);
            const order: string[] = [];
            let locked!: () => void;
            const isLocked = new Promise<void>(resolve => (locked = resolve));
            const holder = unitOfWork.run(async repos => {
                expect(await repos.holidays.lock(WS, h.id)).toEqual(h);
                locked();
                await new Promise(resolve => setTimeout(resolve, 200));
                order.push('lock');
            });
            await isLocked;
            await prisma.holiday.update({ where: { id: h.id }, data: { name: 'Outro' } });
            order.push('update');
            await holder;
            expect(order).toEqual(['lock', 'update']);
            expect(await holidays.lock(OTHER_WS, h.id)).toBeNull();
        });

        it('não grava feriado de outra empresa', async () => {
            const h = holiday('2026-01-20', 'São Sebastião');
            await holidays.insert(WS, h);
            await expect(holidays.update(OTHER_WS, h.id, { name: 'Outro' })).rejects.toThrow(
                'O feriado não pertence à empresa informada.',
            );
            expect((await holidays.findById(WS, h.id))?.name).toBe('São Sebastião');
        });
    });

    describe('regras de prazo', () => {
        it('semeia as regras iniciais uma vez só', async () => {
            await rules.seedDefaults(WS);
            await rules.seedDefaults(WS);

            const list = await rules.list(WS, { archived: false });
            expect(
                list.map(({ name, event, offset, unit, role, active, version, defaultValue }) => ({
                    name,
                    event,
                    offset,
                    unit,
                    role,
                    active,
                    version,
                    defaultValue,
                })),
            ).toEqual(
                DEADLINE_EVENTS.map(e => ({
                    ...e.initialRule,
                    event: e.code,
                    active: true,
                    version: 0,
                    defaultValue: { ...e.initialRule, active: true },
                })).sort((a, b) => a.name.localeCompare(b.name)),
            );
        });

        it('não recria as regras numa empresa que arquivou as suas', async () => {
            await rules.seedDefaults(WS);
            for (const r of await rules.list(WS, { archived: false })) {
                await rules.setArchivedAt(WS, r.id, now);
            }

            await rules.seedDefaults(WS);

            expect(await rules.list(WS, { archived: false })).toEqual([]);
            expect(await rules.list(WS, { archived: true })).toHaveLength(2);
        });

        it('insere, grava e não enxerga regra de outra empresa', async () => {
            const r = rule('Lembrete');
            await rules.insert(WS, r);
            await rules.save(WS, { ...r, offset: 5, version: 1 });

            expect(await rules.findById(WS, r.id)).toEqual({ ...r, offset: 5, version: 1 });
            expect(await rules.findById(OTHER_WS, r.id)).toBeNull();
            expect(await rules.list(OTHER_WS, { archived: false })).toEqual([]);
            await expect(rules.save(OTHER_WS, { ...r, offset: 9 })).rejects.toThrow(
                'A regra de prazo não pertence à empresa informada.',
            );
        });

        it('save não grava o arquivamento; setArchivedAt grava só ele, só na empresa', async () => {
            const r = rule('Lembrete');
            await rules.insert(WS, r);
            await rules.save(WS, { ...r, archivedAt: now });
            expect((await rules.findById(WS, r.id))?.archivedAt).toBeNull();

            await rules.setArchivedAt(WS, r.id, now);
            expect(await rules.findById(WS, r.id)).toEqual({ ...r, archivedAt: now });
            await expect(rules.setArchivedAt(OTHER_WS, r.id, null)).rejects.toThrow(
                'A regra de prazo não pertence à empresa informada.',
            );
            await rules.setArchivedAt(WS, r.id, null);
            expect(await rules.findById(WS, r.id)).toEqual(r);
        });

        it('lock trava a regra até o fim da transação: outra gravação espera', async () => {
            const r = rule('Lembrete');
            await rules.insert(WS, r);
            const order: string[] = [];
            let locked!: () => void;
            const isLocked = new Promise<void>(resolve => (locked = resolve));
            const holder = unitOfWork.run(async repos => {
                expect(await repos.deadlineRules.lock(WS, r.id)).toEqual(r);
                locked();
                await new Promise(resolve => setTimeout(resolve, 200));
                order.push('lock');
            });
            await isLocked;
            await prisma.deadlineRule.update({ where: { id: r.id }, data: { name: 'Outro' } });
            order.push('update');
            await holder;
            expect(order).toEqual(['lock', 'update']);
            expect(await rules.lock(OTHER_WS, r.id)).toBeNull();
        });

        it('recusa deslocamento zero gravado direto no banco', async () => {
            await rules.insert(WS, rule('Lembrete'));
            await expect(
                prisma.$executeRaw`UPDATE deadline_rules SET "offset" = 0 WHERE workspace_id = ${WS}::uuid`,
            ).rejects.toThrow(/deadline_rules_offset_check/);
        });
    });

    it('a unidade de trabalho entrega os repositórios novos na mesma transação', async () => {
        await expect(
            unitOfWork.run(async repos => {
                await repos.products.seedDefaults(WS);
                await repos.deadlineRules.seedDefaults(WS);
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
