/**
 * Grava a inclusão e o arquivamento de uma regra de prazo com a auditoria, cada um numa transação.
 *
 * @module commit-deadline-rule-change
 * @author presencia.com.br
 */
import { commitLockedChange } from '@/application/audit/commit-locked-change.js';
import { entityAudit } from '@/application/audit/entity-audit.js';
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

/** Audita os campos de negócio da entidade. */
export const deadlineRuleAudit = entityAudit<DeadlineRule>('deadline_rule', deadlineRuleSnapshot);

/** Insere a regra nova e audita a inclusão numa só transação. */
export async function insertDeadlineRule(
    unitOfWork: IUnitOfWork,
    workspaceId: string,
    actorId: string,
    rule: DeadlineRule,
): Promise<void> {
    await unitOfWork.run(async ({ deadlineRules, audit }) => {
        await deadlineRules.insert(workspaceId, rule);
        await audit.append(workspaceId, deadlineRuleAudit(actorId, null, rule));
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
    return unitOfWork.run(repos =>
        commitLockedChange({
            lock: () => repos.deadlineRules.lock(workspaceId, id),
            notFound: deadlineRuleNotFound,
            decide: before =>
                Promise.resolve(
                    (before.archivedAt === null) === (archivedAt === null) ? null : { archivedAt },
                ),
            write: async (before, changes) => {
                await repos.deadlineRules.setArchivedAt(workspaceId, id, changes.archivedAt);
                return { ...before, ...changes };
            },
            audit: (before, after) =>
                repos.audit.append(workspaceId, deadlineRuleAudit(actorId, before, after)),
        }),
    );
}
