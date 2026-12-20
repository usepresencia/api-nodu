/**
 * Caso de uso: desarquivar uma regra de prazo da empresa.
 *
 * @module unarchive-deadline-rule.service
 * @author presencia.com.br
 */
import {
    AttachExampleDueAtService,
    type DeadlineRuleEntry,
} from '@/application/deadline-rules/attach-example-due-at.service.js';
import { setDeadlineRuleArchivedAt } from '@/application/deadline-rules/commit-deadline-rule-change.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { Inject, Injectable } from '@nestjs/common';

/** Desarquiva a regra e audita, sem versão nova; desarquivar uma ativa não muda nada. */
@Injectable()
export class UnarchiveDeadlineRuleService {
    constructor(
        private readonly examples: AttachExampleDueAtService,
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
    ) {}

    /**
     * Desarquiva a regra.
     *
     * @throws DomainError `NOT_FOUND` se a empresa não tem a regra
     */
    async execute(workspaceId: string, actorId: string, id: string): Promise<DeadlineRuleEntry> {
        const rule = await setDeadlineRuleArchivedAt(
            this.unitOfWork,
            workspaceId,
            actorId,
            id,
            null,
        );
        const [entry] = await this.examples.execute(workspaceId, [rule]);
        return entry;
    }
}
