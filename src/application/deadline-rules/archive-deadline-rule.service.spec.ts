/**
 * Testes do arquivamento das regras de prazo diante de gravações concorrentes.
 *
 * @module archive-deadline-rule.service.spec
 * @author presencia.com.br
 */
import { BuildWorkspaceCalendarService } from '@/application/calendar/build-workspace-calendar.service.js';
import { ArchiveDeadlineRuleService } from '@/application/deadline-rules/archive-deadline-rule.service.js';
import { AttachExampleDueAtService } from '@/application/deadline-rules/attach-example-due-at.service.js';
import { UnarchiveDeadlineRuleService } from '@/application/deadline-rules/unarchive-deadline-rule.service.js';
import { InMemoryDeadlineRuleRepository } from '@test/support/in-memory-deadline-rule.repository.js';
import { InMemoryHolidayRepository } from '@test/support/in-memory-holiday.repository.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemorySettingRepository } from '@test/support/in-memory-setting.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';
import { seedRuleFixtures } from '@test/support/seed-catalog-fixtures.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-17T12:00:00.000Z');

async function setup() {
    const deadlineRules = new InMemoryDeadlineRuleRepository();
    await seedRuleFixtures(deadlineRules, WS);
    const [rule] = await deadlineRules.list(WS, { archived: false });
    const unitOfWork = new InMemoryUnitOfWork(
        new InMemoryProfileRepository(),
        undefined,
        undefined,
        {
            deadlineRules,
        },
    );
    const clock = { now: () => now };
    const examples = new AttachExampleDueAtService(
        new BuildWorkspaceCalendarService(
            new InMemoryHolidayRepository(),
            new InMemorySettingRepository(),
            clock,
        ),
        clock,
    );
    const archive = new ArchiveDeadlineRuleService(examples, unitOfWork, { now: () => now });
    const unarchive = new UnarchiveDeadlineRuleService(examples, unitOfWork);
    return {
        deadlineRules,
        rule,
        archive,
        unarchive,
        audit: unitOfWork.audit,
    };
}

describe('Arquivar e desarquivar regra de prazo', () => {
    it('arquivar com o retrato da versão 0, depois de um PATCH para a versão 1, mantém a versão 1 e o valor novo', async () => {
        const { deadlineRules, rule, archive } = await setup();
        await deadlineRules.save(WS, { ...rule, offset: 9, version: 1 });
        vi.spyOn(deadlineRules, 'findById').mockResolvedValueOnce(rule);

        await archive.execute(WS, 'owner-1', rule.id);

        expect(await deadlineRules.findById(WS, rule.id)).toMatchObject({
            offset: 9,
            version: 1,
            archivedAt: now,
        });
    });

    it('desarquivar com retrato antigo também não volta a versão nem o valor', async () => {
        const { deadlineRules, rule, unarchive } = await setup();
        await deadlineRules.setArchivedAt(WS, rule.id, now);
        const stale = { ...rule, archivedAt: now };
        await deadlineRules.save(WS, { ...rule, offset: 9, version: 1 });
        vi.spyOn(deadlineRules, 'findById').mockResolvedValueOnce(stale);

        await unarchive.execute(WS, 'owner-1', rule.id);

        expect(await deadlineRules.findById(WS, rule.id)).toMatchObject({
            offset: 9,
            version: 1,
            archivedAt: null,
        });
    });

    it('audita o arquivamento; repetir não audita de novo; outra empresa responde NOT_FOUND', async () => {
        const { rule, archive, audit } = await setup();
        await archive.execute(WS, 'owner-1', rule.id);
        await archive.execute(WS, 'owner-1', rule.id);
        expect(audit.entries).toHaveLength(1);
        expect(audit.entries[0]).toMatchObject({
            entity: 'deadline_rule',
            entityId: rule.id,
            action: 'update',
            before: { archivedAt: null },
            after: { archivedAt: now.toISOString() },
        });
        await expect(archive.execute(OTHER_WS, 'owner-1', rule.id)).rejects.toMatchObject({
            code: 'NOT_FOUND',
        });
    });
});
