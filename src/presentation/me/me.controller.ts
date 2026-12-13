/**
 * Rotas do próprio perfil.
 *
 * @module me.controller
 * @author presencia.com.br
 */
import { RenameOwnProfileService } from '@/application/profiles/rename-own-profile.service.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { CurrentProfile } from '@/infrastructure/auth/current-profile.decorator.js';
import { type MeResponse, toMeResponse } from '@/presentation/me/me.mapper.js';
import { type RenameMeInput, renameMeSchema } from '@/presentation/me/me.schemas.js';
import { ZodValidationPipe } from '@/presentation/pipes/zod-validation.pipe.js';
import { Body, Controller, Get, Patch } from '@nestjs/common';

/** `GET /me` e `PATCH /me`. */
@Controller('me')
export class MeController {
    constructor(private readonly renameOwnProfile: RenameOwnProfileService) {}

    @Get()
    show(@CurrentProfile() profile: Profile): MeResponse {
        return toMeResponse(profile);
    }

    @Patch()
    async rename(
        @CurrentProfile() profile: Profile,
        @Body(new ZodValidationPipe(renameMeSchema)) body: RenameMeInput,
    ): Promise<MeResponse> {
        return toMeResponse(await this.renameOwnProfile.execute(profile.id, body.name));
    }
}
