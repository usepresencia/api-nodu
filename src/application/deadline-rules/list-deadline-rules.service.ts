/**
 * Caso de uso: listar as regras de prazo da empresa.
 *
 * @module list-deadline-rules.service
 * @author presencia.com.br
 */
import {
    type DeadlineRuleEntry,
    ExampleDueAtService,
} from '@/application/deadline-rules/example-due-at.service.js';
import {
    DEADLINE_RULE_REPOSITORY,
    type IDeadlineRuleRepository,
} from '@/domain/repositories/deadline-rule.repository.interface.js';
import { Inject, Injectable } from '@nestjs/common';

/** Lista as regras ativas ou as arquivadas, por criação e depois nome, com o vencimento de exemplo. */
@Injectable()
export class ListDeadlineRulesService {
    constructor(
        @Inject(DEADLINE_RULE_REPOSITORY) private readonly rules: IDeadlineRuleRepository,
        private readonly examples: ExampleDueAtService,
    ) {}

    async execute(workspaceId: string, query: { archived: boolean }): Promise<DeadlineRuleEntry[]> {
        const rules = await this.rules.list(workspaceId, query);
        return this.examples.withExamples(workspaceId, rules);
    }
}
