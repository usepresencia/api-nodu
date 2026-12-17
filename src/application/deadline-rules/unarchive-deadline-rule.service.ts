/**
 * Caso de uso: desarquivar uma regra de prazo da empresa.
 *
 * @module unarchive-deadline-rule.service
 * @author presencia.com.br
 */
import { commitDeadlineRuleChange } from '@/application/deadline-rules/commit-deadline-rule-change.js';
import { deadlineRuleNotFound } from '@/domain/deadline-rules/deadline-rule.errors.js';
import type { DeadlineRule } from '@/domain/deadline-rules/deadline-rule.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { Inject, Injectable } from '@nestjs/common';

/** Desarquiva a regra e audita, sem versão nova; desarquivar uma ativa não muda nada. */
@Injectable()
export class UnarchiveDeadlineRuleService {
    constructor(@Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork) {}

    /**
     * Desarquiva a regra.
     *
     * @throws DomainError `NOT_FOUND` se a empresa não tem a regra
     */
    async execute(workspaceId: string, actorId: string, id: string): Promise<DeadlineRule> {
        const before = await this.unitOfWork.run(({ deadlineRules }) =>
            deadlineRules.findById(workspaceId, id),
        );
        if (!before) throw deadlineRuleNotFound();
        if (!before.archivedAt) return before;
        const after = { ...before, archivedAt: null };
        await commitDeadlineRuleChange(this.unitOfWork, workspaceId, actorId, before, after);
        return after;
    }
}
