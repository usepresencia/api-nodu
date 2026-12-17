/**
 * Rotas das regras de prazo da empresa e do catálogo de eventos.
 *
 * @module deadline-rules.controller
 * @author presencia.com.br
 */
import { ArchiveDeadlineRuleService } from '@/application/deadline-rules/archive-deadline-rule.service.js';
import { CreateDeadlineRuleService } from '@/application/deadline-rules/create-deadline-rule.service.js';
import { ExampleDueAtService } from '@/application/deadline-rules/example-due-at.service.js';
import { ListDeadlineRulesService } from '@/application/deadline-rules/list-deadline-rules.service.js';
import { UnarchiveDeadlineRuleService } from '@/application/deadline-rules/unarchive-deadline-rule.service.js';
import { UpdateDeadlineRuleService } from '@/application/deadline-rules/update-deadline-rule.service.js';
import { DEADLINE_EVENTS } from '@/domain/deadline-rules/deadline-events.js';
import type { DeadlineRule } from '@/domain/deadline-rules/deadline-rule.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import type { Workspace } from '@/domain/workspace/workspace.js';
import { CurrentProfile } from '@/presentation/auth/current-profile.decorator.js';
import { CurrentWorkspace } from '@/presentation/auth/current-workspace.decorator.js';
import { RequireRoles } from '@/presentation/auth/require-roles.decorator.js';
import {
    type DeadlineEventResponse,
    type DeadlineRuleResponse,
    toDeadlineEventResponse,
    toDeadlineRuleResponse,
} from '@/presentation/deadline-rules/deadline-rules.mapper.js';
import {
    type CreateDeadlineRuleInput,
    createDeadlineRuleSchema,
    deadlineRuleIdSchema,
    type ListDeadlineRulesQuery,
    listDeadlineRulesQuerySchema,
    type UpdateDeadlineRuleInput,
    updateDeadlineRuleSchema,
} from '@/presentation/deadline-rules/deadline-rules.schemas.js';
import { ZodValidationPipe } from '@/presentation/pipes/zod-validation.pipe.js';
import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';

const idPipe = new ZodValidationPipe(deadlineRuleIdSchema);

/** `/deadline-rules`: qualquer pessoa da empresa lê; só o proprietário cadastra, edita e arquiva. */
@Controller('deadline-rules')
export class DeadlineRulesController {
    constructor(
        private readonly listDeadlineRules: ListDeadlineRulesService,
        private readonly createDeadlineRule: CreateDeadlineRuleService,
        private readonly updateDeadlineRule: UpdateDeadlineRuleService,
        private readonly archiveDeadlineRule: ArchiveDeadlineRuleService,
        private readonly unarchiveDeadlineRule: UnarchiveDeadlineRuleService,
        private readonly examples: ExampleDueAtService,
    ) {}

    @Get()
    async list(
        @CurrentWorkspace() workspace: Workspace,
        @Query(new ZodValidationPipe(listDeadlineRulesQuerySchema)) query: ListDeadlineRulesQuery,
    ): Promise<{ rules: DeadlineRuleResponse[] }> {
        const rules = await this.listDeadlineRules.execute(workspace.id, query);
        return { rules: rules.map(toDeadlineRuleResponse) };
    }

    @Get('events')
    events(): { events: DeadlineEventResponse[] } {
        return { events: DEADLINE_EVENTS.map(toDeadlineEventResponse) };
    }

    @Post()
    @RequireRoles('owner')
    async create(
        @CurrentWorkspace() workspace: Workspace,
        @CurrentProfile() actor: Profile,
        @Body(new ZodValidationPipe(createDeadlineRuleSchema)) body: CreateDeadlineRuleInput,
    ): Promise<DeadlineRuleResponse> {
        return this.respond(
            workspace.id,
            await this.createDeadlineRule.execute(workspace.id, actor.id, body),
        );
    }

    @Patch(':id')
    async update(
        @CurrentWorkspace() workspace: Workspace,
        @CurrentProfile() actor: Profile,
        @Param('id', idPipe) id: string,
        @Body(new ZodValidationPipe(updateDeadlineRuleSchema)) body: UpdateDeadlineRuleInput,
    ): Promise<DeadlineRuleResponse> {
        const { version, ...value } = body;
        return this.respond(
            workspace.id,
            await this.updateDeadlineRule.execute(workspace.id, actor, id, value, version),
        );
    }

    @Post(':id/archive')
    @HttpCode(200)
    @RequireRoles('owner')
    async archive(
        @CurrentWorkspace() workspace: Workspace,
        @CurrentProfile() actor: Profile,
        @Param('id', idPipe) id: string,
    ): Promise<DeadlineRuleResponse> {
        return this.respond(
            workspace.id,
            await this.archiveDeadlineRule.execute(workspace.id, actor.id, id),
        );
    }

    @Post(':id/unarchive')
    @HttpCode(200)
    @RequireRoles('owner')
    async unarchive(
        @CurrentWorkspace() workspace: Workspace,
        @CurrentProfile() actor: Profile,
        @Param('id', idPipe) id: string,
    ): Promise<DeadlineRuleResponse> {
        return this.respond(
            workspace.id,
            await this.unarchiveDeadlineRule.execute(workspace.id, actor.id, id),
        );
    }

    private async respond(workspaceId: string, rule: DeadlineRule): Promise<DeadlineRuleResponse> {
        const [entry] = await this.examples.withExamples(workspaceId, [rule]);
        return toDeadlineRuleResponse(entry);
    }
}
