/**
 * Rotas dos feriados da empresa.
 *
 * @module holidays.controller
 * @author presencia.com.br
 */
import { ArchiveHolidayService } from '@/application/holidays/archive-holiday.service.js';
import { CreateHolidayService } from '@/application/holidays/create-holiday.service.js';
import { ListHolidaysService } from '@/application/holidays/list-holidays.service.js';
import { RenameHolidayService } from '@/application/holidays/rename-holiday.service.js';
import { UnarchiveHolidayService } from '@/application/holidays/unarchive-holiday.service.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import type { Workspace } from '@/domain/workspace/workspace.js';
import { CurrentProfile } from '@/presentation/auth/current-profile.decorator.js';
import { CurrentWorkspace } from '@/presentation/auth/current-workspace.decorator.js';
import { RequireRoles } from '@/presentation/auth/require-roles.decorator.js';
import {
    type HolidayResponse,
    toCompanyHolidayResponse,
    toHolidayResponse,
} from '@/presentation/holidays/holidays.mapper.js';
import {
    type CreateHolidayInput,
    createHolidaySchema,
    holidayIdSchema,
    type ListHolidaysQuery,
    listHolidaysQuerySchema,
    type RenameHolidayInput,
    renameHolidaySchema,
} from '@/presentation/holidays/holidays.schemas.js';
import { ZodValidationPipe } from '@/presentation/pipes/zod-validation.pipe.js';
import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';

const idPipe = new ZodValidationPipe(holidayIdSchema);

/** `/holidays`: qualquer pessoa da empresa lê; só o proprietário inclui, renomeia e arquiva. */
@Controller('holidays')
export class HolidaysController {
    constructor(
        private readonly listHolidays: ListHolidaysService,
        private readonly createHoliday: CreateHolidayService,
        private readonly renameHoliday: RenameHolidayService,
        private readonly archiveHoliday: ArchiveHolidayService,
        private readonly unarchiveHoliday: UnarchiveHolidayService,
    ) {}

    @Get()
    async list(
        @CurrentWorkspace() workspace: Workspace,
        @Query(new ZodValidationPipe(listHolidaysQuerySchema)) query: ListHolidaysQuery,
    ): Promise<{ holidays: HolidayResponse[] }> {
        const holidays = await this.listHolidays.execute(workspace.id, query);
        return { holidays: holidays.map(toHolidayResponse) };
    }

    @Post()
    @RequireRoles('owner')
    async create(
        @CurrentWorkspace() workspace: Workspace,
        @CurrentProfile() actor: Profile,
        @Body(new ZodValidationPipe(createHolidaySchema)) body: CreateHolidayInput,
    ): Promise<HolidayResponse> {
        return toCompanyHolidayResponse(
            await this.createHoliday.execute(workspace.id, actor.id, body),
        );
    }

    @Patch(':id')
    @RequireRoles('owner')
    async rename(
        @CurrentWorkspace() workspace: Workspace,
        @CurrentProfile() actor: Profile,
        @Param('id', idPipe) id: string,
        @Body(new ZodValidationPipe(renameHolidaySchema)) body: RenameHolidayInput,
    ): Promise<HolidayResponse> {
        return toCompanyHolidayResponse(
            await this.renameHoliday.execute(workspace.id, actor.id, id, body.name),
        );
    }

    @Post(':id/archive')
    @HttpCode(200)
    @RequireRoles('owner')
    async archive(
        @CurrentWorkspace() workspace: Workspace,
        @CurrentProfile() actor: Profile,
        @Param('id', idPipe) id: string,
    ): Promise<HolidayResponse> {
        return toCompanyHolidayResponse(
            await this.archiveHoliday.execute(workspace.id, actor.id, id),
        );
    }

    @Post(':id/unarchive')
    @HttpCode(200)
    @RequireRoles('owner')
    async unarchive(
        @CurrentWorkspace() workspace: Workspace,
        @CurrentProfile() actor: Profile,
        @Param('id', idPipe) id: string,
    ): Promise<HolidayResponse> {
        return toCompanyHolidayResponse(
            await this.unarchiveHoliday.execute(workspace.id, actor.id, id),
        );
    }
}
