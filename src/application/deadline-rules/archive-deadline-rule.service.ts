/**
 * Caso de uso: arquivar uma regra de prazo da empresa.
 *
 * @module archive-deadline-rule.service
 * @author presencia.com.br
 */
import { commitDeadlineRuleChange } from '@/application/deadline-rules/commit-deadline-rule-change.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import { deadlineRuleNotFound } from '@/domain/deadline-rules/deadline-rule.errors.js';
import type { DeadlineRule } from '@/domain/deadline-rules/deadline-rule.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { Inject, Injectable } from '@nestjs/common';

/** Arquiva a regra e audita, sem versão nova; arquivar de novo não muda nada. */
@Injectable()
export class ArchiveDeadlineRuleService {
    constructor(
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    /**
     * Arquiva a regra.
     *
     * @throws DomainError `NOT_FOUND` se a empresa não tem a regra
     */
    async execute(workspaceId: string, actorId: string, id: string): Promise<DeadlineRule> {
        const before = await this.unitOfWork.run(({ deadlineRules }) =>
            deadlineRules.findById(workspaceId, id),
        );
        if (!before) throw deadlineRuleNotFound();
        if (before.archivedAt) return before;
        const after = { ...before, archivedAt: this.clock.now() };
        await commitDeadlineRuleChange(this.unitOfWork, workspaceId, actorId, before, after);
        return after;
    }
}
