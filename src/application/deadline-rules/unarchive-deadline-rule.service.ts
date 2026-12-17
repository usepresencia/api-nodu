/**
 * Caso de uso: desarquivar uma regra de prazo da empresa.
 *
 * @module unarchive-deadline-rule.service
 * @author presencia.com.br
 */
import { setDeadlineRuleArchivedAt } from '@/application/deadline-rules/commit-deadline-rule-change.js';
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
    execute(workspaceId: string, actorId: string, id: string): Promise<DeadlineRule> {
        return setDeadlineRuleArchivedAt(this.unitOfWork, workspaceId, actorId, id, null);
    }
}
