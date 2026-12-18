/**
 * Rotas das configurações da empresa.
 *
 * @module settings.controller
 * @author presencia.com.br
 */
import {
    ListSettingsService,
    type SettingsView,
} from '@/application/settings/list-settings.service.js';
import type { SettingState } from '@/application/settings/setting-resource.js';
import { UpdateSettingService } from '@/application/settings/update-setting.service.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { parseSettingKey } from '@/domain/settings/setting-key.js';
import { settingContextOf } from '@/presentation/common/setting-context.js';
import { VersionedSubject } from '@/presentation/versions/versioned-access.decorator.js';
import { VersionedAccessGuard } from '@/presentation/versions/versioned-access.guard.js';
import { UseGuards } from '@nestjs/common';

import { subjectNotFound } from '@/domain/versions/version.errors.js';
import type { Workspace } from '@/domain/workspace/workspace.js';
import { CurrentProfile } from '@/presentation/auth/current-profile.decorator.js';
import { CurrentWorkspace } from '@/presentation/auth/current-workspace.decorator.js';
import { ZodValidationPipe } from '@/presentation/pipes/zod-validation.pipe.js';
import {
    type UpdateChecklistInput,
    updateChecklistSchema,
    type UpdateSettingInput,
    updateSettingSchema,
} from '@/presentation/settings/settings.schemas.js';
import { Body, Controller, Get, Param, Put } from '@nestjs/common';

/** `/config`: qualquer pessoa da empresa lê; grava quem o registro da chave permite. */
@Controller('config')
export class SettingsController {
    constructor(
        private readonly listSettings: ListSettingsService,
        private readonly updateSetting: UpdateSettingService,
    ) {}

    @Get()
    list(@CurrentWorkspace() workspace: Workspace): Promise<SettingsView> {
        return this.listSettings.execute(workspace.id, settingContextOf(workspace));
    }

    @Put('publication_checklist')
    @VersionedSubject({ fixed: 'config:publication_checklist' })
    @UseGuards(VersionedAccessGuard)
    updateChecklist(
        @CurrentWorkspace() workspace: Workspace,
        @CurrentProfile() actor: Profile,
        @Body(new ZodValidationPipe(updateChecklistSchema)) body: UpdateChecklistInput,
    ): Promise<SettingState> {
        return this.updateSetting.execute(
            workspace.id,
            actor,
            'publication_checklist',
            body.text,
            body.version,
        );
    }

    @Put(':key')
    @VersionedSubject({ kind: 'config', parameter: 'key' })
    @UseGuards(VersionedAccessGuard)
    update(
        @CurrentWorkspace() workspace: Workspace,
        @CurrentProfile() actor: Profile,
        @Param('key') raw: string,
        @Body(new ZodValidationPipe(updateSettingSchema)) body: UpdateSettingInput,
    ): Promise<SettingState> {
        const key = parseSettingKey(raw);
        if (!key) throw subjectNotFound();
        return this.updateSetting.execute(workspace.id, actor, key, body.value, body.version);
    }
}
