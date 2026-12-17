/**
 * Caso de uso: arquivar uma regra de prazo da empresa.
 *
 * @module archive-deadline-rule.service
 * @author presencia.com.br
 */
import { setDeadlineRuleArchivedAt } from '@/application/deadline-rules/commit-deadline-rule-change.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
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
    execute(workspaceId: string, actorId: string, id: string): Promise<DeadlineRule> {
        return setDeadlineRuleArchivedAt(
            this.unitOfWork,
            workspaceId,
            actorId,
            id,
            this.clock.now(),
        );
    }
}
