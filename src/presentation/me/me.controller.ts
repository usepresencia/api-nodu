/**
 * Rotas do próprio perfil.
 *
 * @module me.controller
 * @author presencia.com.br
 */
import { RenameOwnProfileService } from '@/application/profiles/rename-own-profile.service.js';
import type { Env } from '@/config/env.schema.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { CurrentProfile } from '@/presentation/auth/current-profile.decorator.js';
import { type MeResponse, type MeWorkspace, toMeResponse } from '@/presentation/me/me.mapper.js';
import { type RenameMeInput, renameMeSchema } from '@/presentation/me/me.schemas.js';
import { ZodValidationPipe } from '@/presentation/pipes/zod-validation.pipe.js';
import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** `GET /me` e `PATCH /me`. */
@Controller('me')
export class MeController {
    private readonly workspace: MeWorkspace;

    constructor(
        private readonly renameOwnProfile: RenameOwnProfileService,
        config: ConfigService<Env, true>,
    ) {
        this.workspace = {
            id: config.get('NODU_WORKSPACE_ID', { infer: true }),
            name: config.get('NODU_WORKSPACE_NAME', { infer: true }),
        };
    }

    @Get()
    show(@CurrentProfile() profile: Profile): MeResponse {
        return toMeResponse(profile, this.workspace);
    }

    @Patch()
    async rename(
        @CurrentProfile() profile: Profile,
        @Body(new ZodValidationPipe(renameMeSchema)) body: RenameMeInput,
    ): Promise<MeResponse> {
        return toMeResponse(
            await this.renameOwnProfile.execute(profile.id, body.name),
            this.workspace,
        );
    }
}
