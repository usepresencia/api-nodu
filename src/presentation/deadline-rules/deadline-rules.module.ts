/**
 * Módulo das regras de prazo da empresa.
 *
 * @module deadline-rules.module
 * @author presencia.com.br
 */
import { ArchiveDeadlineRuleService } from '@/application/deadline-rules/archive-deadline-rule.service.js';
import { CreateDeadlineRuleService } from '@/application/deadline-rules/create-deadline-rule.service.js';
import { ExampleDueAtService } from '@/application/deadline-rules/example-due-at.service.js';
import { ListDeadlineRulesService } from '@/application/deadline-rules/list-deadline-rules.service.js';
import { UnarchiveDeadlineRuleService } from '@/application/deadline-rules/unarchive-deadline-rule.service.js';
import { UpdateDeadlineRuleService } from '@/application/deadline-rules/update-deadline-rule.service.js';
import { DeadlineRulesController } from '@/presentation/deadline-rules/deadline-rules.controller.js';
import { HolidaysModule } from '@/presentation/holidays/holidays.module.js';
import { Module } from '@nestjs/common';

/** Registra o `DeadlineRulesController` e os casos de uso; o calendário vem do `HolidaysModule`. */
@Module({
    imports: [HolidaysModule],
    controllers: [DeadlineRulesController],
    providers: [
        ListDeadlineRulesService,
        CreateDeadlineRuleService,
        UpdateDeadlineRuleService,
        ArchiveDeadlineRuleService,
        UnarchiveDeadlineRuleService,
        ExampleDueAtService,
    ],
})
export class DeadlineRulesModule {}
