/**
 * Caso de uso: editar uma regra de prazo da empresa.
 *
 * @module update-deadline-rule.service
 * @author presencia.com.br
 */
import { DEADLINE_RULE_RESOURCE } from '@/application/deadline-rules/deadline-rule-resource.js';
import { commitVersionedChange } from '@/application/versions/commit-versioned-change.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import { deadlineRuleNotFound } from '@/domain/deadline-rules/deadline-rule.errors.js';
import type { DeadlineRule, DeadlineRuleValue } from '@/domain/deadline-rules/deadline-rule.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { subjectWriteForbidden } from '@/domain/versions/version.errors.js';
import { Inject, Injectable } from '@nestjs/common';

/** Grava nome, deslocamento, unidade, papel e uso da regra com versão nova e auditoria. */
@Injectable()
export class UpdateDeadlineRuleService {
    constructor(
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    /**
     * Grava o valor e devolve a regra já na versão nova.
     *
     * @throws DomainError `FORBIDDEN` se o papel não grava regras; `NOT_FOUND` se a empresa não tem a
     *   regra; `SETTING_INVALID` se o evento da regra não aceita a unidade; `CONFLICT` se
     *   `expectedVersion` não é a atual
     */
    async execute(
        workspaceId: string,
        actor: Profile,
        id: string,
        value: DeadlineRuleValue,
        expectedVersion: number,
    ): Promise<DeadlineRule> {
        const subject = { kind: 'deadline_rule', id } as const;
        if (!DEADLINE_RULE_RESOURCE.writers(subject).some(role => actor.roles.includes(role))) {
            throw subjectWriteForbidden();
        }
        await commitVersionedChange(
            { unitOfWork: this.unitOfWork, clock: this.clock },
            {
                workspaceId,
                actorId: actor.id,
                subject,
                expectedVersion,
                value,
                restoredFrom: null,
                resource: DEADLINE_RULE_RESOURCE,
            },
        );
        const rule = await this.unitOfWork.run(repos =>
            repos.deadlineRules.findById(workspaceId, id),
        );
        if (!rule) throw deadlineRuleNotFound();
        return rule;
    }
}
