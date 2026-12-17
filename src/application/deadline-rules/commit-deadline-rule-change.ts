/**
 * Grava a inclusão e o arquivamento de uma regra de prazo com a auditoria, cada um numa transação.
 *
 * @module commit-deadline-rule-change
 * @author presencia.com.br
 */
import { auditOf } from '@/domain/audit/audit-entry.js';
import { deadlineRuleNotFound } from '@/domain/deadline-rules/deadline-rule.errors.js';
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

const auditEntry = (actorId: string, before: DeadlineRule | null, after: DeadlineRule) =>
    auditOf({
        actorId,
        origin: 'user',
        entity: 'deadline_rule',
        entityId: after.id,
        before: before && deadlineRuleSnapshot(before),
        after: deadlineRuleSnapshot(after),
    });

/** Insere a regra nova e audita a inclusão numa só transação. */
export async function insertDeadlineRule(
    unitOfWork: IUnitOfWork,
    workspaceId: string,
    actorId: string,
    rule: DeadlineRule,
): Promise<void> {
    await unitOfWork.run(async ({ deadlineRules, audit }) => {
        await deadlineRules.insert(workspaceId, rule);
        await audit.append(workspaceId, auditEntry(actorId, null, rule));
    });
}

/**
 * Numa só transação, trava e lê a regra, grava só o arquivamento (nulo desarquiva) e audita; se ela já está
 * no estado pedido, devolve sem gravar. Valor e versão nunca são regravados aqui.
 *
 * @throws DomainError `NOT_FOUND` se a empresa não tem a regra
 */
export function setDeadlineRuleArchivedAt(
    unitOfWork: IUnitOfWork,
    workspaceId: string,
    actorId: string,
    id: string,
    archivedAt: Date | null,
): Promise<DeadlineRule> {
    return unitOfWork.run(async ({ deadlineRules, audit }) => {
        const before = await deadlineRules.lock(workspaceId, id);
        if (!before) throw deadlineRuleNotFound();
        if ((before.archivedAt === null) === (archivedAt === null)) return before;
        const after = { ...before, archivedAt };
        await deadlineRules.setArchivedAt(workspaceId, id, archivedAt);
        await audit.append(workspaceId, auditEntry(actorId, before, after));
        return after;
    });
}
