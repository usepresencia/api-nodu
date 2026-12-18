/**
 * Módulo das regras de prazo da empresa.
 *
 * @module deadline-rules.module
 * @author presencia.com.br
 */
import { ArchiveDeadlineRuleService } from '@/application/deadline-rules/archive-deadline-rule.service.js';
import { AttachExampleDueAtService } from '@/application/deadline-rules/attach-example-due-at.service.js';
import { CreateDeadlineRuleService } from '@/application/deadline-rules/create-deadline-rule.service.js';
import { ListDeadlineEventsService } from '@/application/deadline-rules/list-deadline-events.service.js';
import { ListDeadlineRulesService } from '@/application/deadline-rules/list-deadline-rules.service.js';
import { UnarchiveDeadlineRuleService } from '@/application/deadline-rules/unarchive-deadline-rule.service.js';
import { UpdateDeadlineRuleService } from '@/application/deadline-rules/update-deadline-rule.service.js';
import { CalendarModule } from '@/presentation/calendar/calendar.module.js';
import { DeadlineRulesController } from '@/presentation/deadline-rules/deadline-rules.controller.js';
import { Module } from '@nestjs/common';

/** Registra o `DeadlineRulesController` e os casos de uso; o calendário vem do `HolidaysModule`. */
@Module({
    imports: [CalendarModule],
    controllers: [DeadlineRulesController],
    providers: [
        ListDeadlineEventsService,
        ListDeadlineRulesService,
        CreateDeadlineRuleService,
        UpdateDeadlineRuleService,
        ArchiveDeadlineRuleService,
        UnarchiveDeadlineRuleService,
        AttachExampleDueAtService,
    ],
})
export class DeadlineRulesModule {}
