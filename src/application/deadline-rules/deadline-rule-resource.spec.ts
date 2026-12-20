/**
 * Testes do recurso versionado das regras de prazo.
 *
 * @module deadline-rule-resource.spec
 * @author presencia.com.br
 */
import { DEADLINE_RULE_RESOURCE } from '@/application/deadline-rules/deadline-rule-resource.js';
import type { DeadlineRule } from '@/domain/deadline-rules/deadline-rule.js';
import type { TransactionalRepositories } from '@/domain/repositories/unit-of-work.interface.js';
import { InMemoryDeadlineRuleRepository } from '@test/support/in-memory-deadline-rule.repository.js';
import { seedRuleFixtures } from '@test/support/seed-catalog-fixtures.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-17T12:00:00.000Z');
const ctx = { workspaceName: 'A' };
const initial = {
    name: 'Campanha parada',
    offset: 1,
    unit: 'business_hours',
    role: 'performance',
    active: true,
} as const;

async function setup() {
    const deadlineRules = new InMemoryDeadlineRuleRepository();
    await seedRuleFixtures(deadlineRules, WS);
    const stalled = (await deadlineRules.list(WS, { archived: false })).find(
        r => r.event === 'campaign_stalled',
    ) as DeadlineRule;
    const repos = { deadlineRules } as unknown as TransactionalRepositories;
    const subject = { kind: 'deadline_rule', id: stalled.id } as const;
    return { deadlineRules, repos, stalled, subject };
}

describe('DEADLINE_RULE_RESOURCE', () => {
    it('só o proprietário grava', async () => {
        const { subject } = await setup();
        expect(DEADLINE_RULE_RESOURCE.writers(subject)).toEqual(['owner']);
    });

    it('a regra semeada está na versão 0 com o valor inicial; de outra empresa não existe', async () => {
        const { repos, subject } = await setup();
        expect(await DEADLINE_RULE_RESOURCE.current(repos, WS, subject)).toEqual({
            version: 0,
            value: initial,
        });
        expect(await DEADLINE_RULE_RESOURCE.current(repos, OTHER_WS, subject)).toBeNull();
    });

    it('a regra arquivada continua existindo para o histórico', async () => {
        const { repos, subject, stalled, deadlineRules } = await setup();
        await deadlineRules.setArchivedAt(WS, stalled.id, now);
        expect(await DEADLINE_RULE_RESOURCE.current(repos, WS, subject)).not.toBeNull();
    });

    it('PATCH com retrato antigo (não arquivado) não desarquiva a regra', async () => {
        const { repos, subject, stalled, deadlineRules } = await setup();
        await deadlineRules.setArchivedAt(WS, stalled.id, now);
        vi.spyOn(deadlineRules, 'findById').mockResolvedValueOnce(stalled);
        await DEADLINE_RULE_RESOURCE.write(
            repos,
            WS,
            subject,
            { ...initial, offset: 4 },
            'o',
            1,
            now,
        );
        expect(await deadlineRules.findById(WS, stalled.id)).toMatchObject({
            offset: 4,
            version: 1,
            archivedAt: now,
        });
    });

    it('o padrão é o valor guardado na regra', async () => {
        const { repos, subject } = await setup();
        expect(await DEADLINE_RULE_RESOURCE.defaultValue(repos, WS, subject, ctx)).toEqual(initial);
    });

    it('grava o valor e a versão, sem trocar o evento, e audita como atualização', async () => {
        const { repos, subject, stalled, deadlineRules } = await setup();
        const next = { ...initial, name: 'Sem giro', offset: 3, unit: 'business_days' };
        const { audit: entry } = await DEADLINE_RULE_RESOURCE.write(
            repos,
            WS,
            subject,
            next,
            'o',
            1,
            now,
        );
        expect(await deadlineRules.findById(WS, stalled.id)).toMatchObject({
            ...next,
            event: 'campaign_stalled',
            version: 1,
        });
        expect(entry).toMatchObject({
            actorId: 'o',
            origin: 'user',
            entity: 'deadline_rule',
            entityId: stalled.id,
            action: 'update',
            before: { ...initial, event: 'campaign_stalled', archivedAt: null },
            after: { ...next, event: 'campaign_stalled', archivedAt: null },
        });
    });

    it('valor nulo grava o padrão da regra', async () => {
        const { repos, subject, stalled, deadlineRules } = await setup();
        await DEADLINE_RULE_RESOURCE.write(
            repos,
            WS,
            subject,
            { ...initial, offset: 9 },
            'o',
            1,
            now,
        );
        await DEADLINE_RULE_RESOURCE.write(repos, WS, subject, null, 'o', 2, now);
        expect(await deadlineRules.findById(WS, stalled.id)).toMatchObject({
            ...initial,
            version: 2,
        });
    });

    it.each([
        ['VALIDATION_ERROR', { ...initial, offset: 0 }],
        ['VALUE_INVALID', { ...initial, unit: 'calendar_days' }],
    ])('valor recusado com %s, sem gravar', async (code, value) => {
        const { repos, subject, stalled, deadlineRules } = await setup();
        await expect(
            DEADLINE_RULE_RESOURCE.write(repos, WS, subject, value, 'o', 1, now),
        ).rejects.toMatchObject({ code });
        expect(await deadlineRules.findById(WS, stalled.id)).toMatchObject({ version: 0 });
    });
});
