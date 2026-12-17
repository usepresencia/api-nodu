/**
 * Grava a inclusão ou o arquivamento de uma regra de prazo com a auditoria.
 *
 * @module commit-deadline-rule-change
 * @author presencia.com.br
 */
import { auditOf } from '@/domain/audit/audit-entry.js';
import type { DeadlineRule } from '@/domain/deadline-rules/deadline-rule.js';
import type { IUnitOfWork } from '@/domain/repositories/unit-of-work.interface.js';

/** Campos da regra registrados na auditoria. */
export const deadlineRuleSnapshot = ({
    name,
    event,
    offset,
    unit,
    role,
    active,
    archivedAt,
}: DeadlineRule) => ({ name, event, offset, unit, role, active, archivedAt });

/** Grava a regra (`insert` ou `save`) e a auditoria da empresa numa só transação; `before` nulo é inclusão. */
export async function commitDeadlineRuleChange(
    unitOfWork: IUnitOfWork,
    workspaceId: string,
    actorId: string,
    before: DeadlineRule | null,
    after: DeadlineRule,
): Promise<void> {
    const entry = auditOf({
        actorId,
        origin: 'user',
        entity: 'deadline_rule',
        entityId: after.id,
        before: before && deadlineRuleSnapshot(before),
        after: deadlineRuleSnapshot(after),
    });
    await unitOfWork.run(async ({ deadlineRules, audit }) => {
        await (before
            ? deadlineRules.save(workspaceId, after)
            : deadlineRules.insert(workspaceId, after));
        await audit.append(workspaceId, entry);
    });
}
