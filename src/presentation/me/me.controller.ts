/**
 * Rotas do próprio perfil.
 *
 * @module me.controller
 * @author presencia.com.br
 */
import { RenameOwnProfileService } from '@/application/profiles/rename-own-profile.service.js';
import { GetBrandService } from '@/application/settings/get-brand.service.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import type { Workspace } from '@/domain/workspace/workspace.js';
import { CurrentProfile } from '@/presentation/auth/current-profile.decorator.js';
import {
    CurrentWorkspace,
    CurrentWorkspaces,
} from '@/presentation/auth/current-workspace.decorator.js';
import { settingContextOf } from '@/presentation/common/setting-context.js';
import { type MeResponse, toMeResponse } from '@/presentation/me/me.mapper.js';
import { type RenameMeInput, renameMeSchema } from '@/presentation/me/me.schemas.js';
import { ZodValidationPipe } from '@/presentation/pipes/zod-validation.pipe.js';
import { Body, Controller, Get, Patch } from '@nestjs/common';

/** `GET /me` e `PATCH /me`. */
@Controller('me')
export class MeController {
    constructor(
        private readonly renameOwnProfile: RenameOwnProfileService,
        private readonly getBrand: GetBrandService,
    ) {}

    /** Marca da empresa, com o nome do token como padrão. */
    private brandOf(workspace: Workspace) {
        return this.getBrand.execute(workspace.id, settingContextOf(workspace));
    }

    @Get()
    async show(
        @CurrentProfile() profile: Profile,
        @CurrentWorkspace() workspace: Workspace,
        @CurrentWorkspaces() workspaces: Workspace[],
    ): Promise<MeResponse> {
        return toMeResponse(profile, workspace, workspaces, await this.brandOf(workspace));
    }

    @Patch()
    async rename(
        @CurrentProfile() profile: Profile,
        @CurrentWorkspace() workspace: Workspace,
        @CurrentWorkspaces() workspaces: Workspace[],
        @Body(new ZodValidationPipe(renameMeSchema)) body: RenameMeInput,
    ): Promise<MeResponse> {
        return toMeResponse(
            await this.renameOwnProfile.execute(workspace.id, profile.id, body.name),
            workspace,
            workspaces,
            await this.brandOf(workspace),
        );
    }
}
