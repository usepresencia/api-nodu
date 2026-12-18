/**
 * Caso de uso: cadastrar uma regra de prazo da empresa.
 *
 * @module create-deadline-rule.service
 * @author presencia.com.br
 */
import {
    AttachExampleDueAtService,
    type DeadlineRuleEntry,
} from '@/application/deadline-rules/attach-example-due-at.service.js';
import { insertDeadlineRule } from '@/application/deadline-rules/commit-deadline-rule-change.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import { validateDeadlineRuleValue } from '@/domain/deadline-rules/deadline-rule-value.js';
import type { DeadlineRule, DeadlineRuleValue } from '@/domain/deadline-rules/deadline-rule.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

/** Dados da regra nova: o evento do catálogo e os campos editáveis, sem o uso. */
type NewDeadlineRule = Omit<DeadlineRuleValue, 'active'> & { event: string };

/** Cadastra a regra em uso, na versão 0, com o próprio valor como padrão, e audita a inclusão. */
@Injectable()
export class CreateDeadlineRuleService {
    constructor(
        private readonly examples: AttachExampleDueAtService,
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    /**
     * Grava a regra nova.
     *
     * @throws DomainError `VALUE_INVALID` se o evento não está no catálogo ou não aceita a unidade
     */
    async execute(
        workspaceId: string,
        actorId: string,
        { event, ...fields }: NewDeadlineRule,
    ): Promise<DeadlineRuleEntry> {
        const value = validateDeadlineRuleValue(event, { ...fields, active: true });
        const rule: DeadlineRule = {
            ...value,
            id: randomUUID(),
            event,
            version: 0,
            archivedAt: null,
            createdAt: this.clock.now(),
            defaultValue: value,
        };
        await insertDeadlineRule(this.unitOfWork, workspaceId, actorId, rule);
        const [entry] = await this.examples.execute(workspaceId, [rule]);
        return entry;
    }
}
