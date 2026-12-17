/**
 * Vencimento de exemplo das regras de prazo, pelo calendário da empresa.
 *
 * @module example-due-at.service
 * @author presencia.com.br
 */
import { WorkspaceCalendarService } from '@/application/calendar/workspace-calendar.service.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import { deadlineDueAt } from '@/domain/deadline-rules/deadline-due-at.js';
import type { DeadlineRule } from '@/domain/deadline-rules/deadline-rule.js';
import { Inject, Injectable } from '@nestjs/common';

/** Regra com o vencimento que teria se o evento acontecesse agora. */
export type DeadlineRuleEntry = DeadlineRule & { exampleDueAt: Date };

/** Acrescenta às regras o vencimento de exemplo, montando o calendário da empresa uma vez só. */
@Injectable()
export class ExampleDueAtService {
    constructor(
        private readonly calendars: WorkspaceCalendarService,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    async withExamples(workspaceId: string, rules: DeadlineRule[]): Promise<DeadlineRuleEntry[]> {
        const calendar = await this.calendars.forWorkspace(workspaceId);
        const now = this.clock.now();
        return rules.map(rule => ({ ...rule, exampleDueAt: deadlineDueAt(calendar, rule, now) }));
    }
}
