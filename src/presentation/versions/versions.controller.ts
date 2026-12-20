/**
 * Rotas do histórico de versões (proprietários) e da restauração (quem grava o assunto).
 *
 * @module versions.controller
 * @author presencia.com.br
 */
import { ListVersionsService } from '@/application/versions/list-versions.service.js';
import { RestoreVersionService } from '@/application/versions/restore-version.service.js';
import { parseSubject, type Subject } from '@/application/versions/versioned-subject.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { subjectNotFound } from '@/domain/versions/version.errors.js';
import type { Workspace } from '@/domain/workspace/workspace.js';
import { CurrentProfile } from '@/presentation/auth/current-profile.decorator.js';
import { CurrentWorkspace } from '@/presentation/auth/current-workspace.decorator.js';
import { settingContextOf } from '@/presentation/common/setting-context.js';
import { ZodValidationPipe } from '@/presentation/pipes/zod-validation.pipe.js';
import { VersionedSubject } from '@/presentation/versions/versioned-access.decorator.js';
import { VersionedAccessGuard } from '@/presentation/versions/versioned-access.guard.js';
import {
    toVersionResponse,
    type VersionResponse,
} from '@/presentation/versions/versions.mapper.js';
import {
    type RestoreVersionInput,
    restoreVersionSchema,
    versionParamSchema,
} from '@/presentation/versions/versions.schemas.js';
import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';

/** Assunto da URL; texto que não é assunto responde `NOT_FOUND`. */
function subjectOf(raw: string): Subject {
    const subject = parseSubject(raw);
    if (!subject) throw subjectNotFound();
    return subject;
}

/** `/config-versions/:subject`: histórico e restauração de chaves, produtos e regras de prazo. */
@Controller('config-versions')
export class VersionsController {
    constructor(
        private readonly listVersions: ListVersionsService,
        private readonly restoreVersion: RestoreVersionService,
    ) {}

    @Get(':subject')
    @VersionedSubject({ raw: true })
    @UseGuards(VersionedAccessGuard)
    async list(
        @CurrentWorkspace() workspace: Workspace,
        @Param('subject') subject: string,
    ): Promise<{ versions: VersionResponse[] }> {
        const items = await this.listVersions.execute(
            workspace.id,
            subjectOf(subject),
            settingContextOf(workspace),
        );
        return { versions: items.map(toVersionResponse) };
    }

    @Post(':subject/:version/restore')
    @VersionedSubject({ raw: true })
    @UseGuards(VersionedAccessGuard)
    @HttpCode(200)
    async restore(
        @CurrentWorkspace() workspace: Workspace,
        @CurrentProfile() actor: Profile,
        @Param('subject') subject: string,
        @Param('version', new ZodValidationPipe(versionParamSchema)) version: number,
        @Body(new ZodValidationPipe(restoreVersionSchema)) body: RestoreVersionInput,
    ): Promise<{ version: number }> {
        return {
            version: await this.restoreVersion.execute(
                workspace.id,
                actor,
                subjectOf(subject),
                version,
                body.version,
            ),
        };
    }
}
