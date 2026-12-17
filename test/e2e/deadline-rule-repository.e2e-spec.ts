/**
 * Teste de integração do repositório de deadline-rule com o PostgreSQL.
 *
 * @module deadline-rule-repository.e2e-spec
 * @author presencia.com.br
 */

import { AppModule } from '@/app.module.js';
import { DEADLINE_EVENTS } from '@/domain/deadline-rules/deadline-events.js';
import type { DeadlineRule } from '@/domain/deadline-rules/deadline-rule.js';
import {
    DEADLINE_RULE_REPOSITORY,
    type IDeadlineRuleRepository,
} from '@/domain/repositories/deadline-rule.repository.interface.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Test, type TestingModule } from '@nestjs/testing';
import { OTHER_WS, WS } from '@test/support/workspaces.js';
import { randomUUID } from 'node:crypto';
import { resetDatabase } from './support/database.js';

const now = new Date('2026-12-17T12:00:00.000Z');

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

describe('repositório de regras de prazo', () => {
    let moduleRef: TestingModule;
    let prisma: PrismaService;
    let rules: IDeadlineRuleRepository;
    let unitOfWork: IUnitOfWork;

    beforeAll(async () => {
        moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        await moduleRef.init();
        prisma = moduleRef.get(PrismaService);
        rules = moduleRef.get(DEADLINE_RULE_REPOSITORY);
        unitOfWork = moduleRef.get(UNIT_OF_WORK);
    });

    beforeEach(async () => {
        await resetDatabase(prisma);
    });

    afterAll(async () => {
        await moduleRef.close();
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
});
