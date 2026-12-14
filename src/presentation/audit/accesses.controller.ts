/**
 * Registro do login da equipe.
 *
 * @module accesses.controller
 * @author presencia.com.br
 */
import { RecordLoginService } from '@/application/audit/record-login.service.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { type RecordAccessInput, recordAccessSchema } from '@/presentation/audit/audit.schemas.js';
import { CurrentProfile } from '@/presentation/auth/current-profile.decorator.js';
import { ZodValidationPipe } from '@/presentation/pipes/zod-validation.pipe.js';
import { Body, Controller, HttpCode, Post } from '@nestjs/common';

/** `/accesses`: qualquer pessoa logada registra o próprio login. */
@Controller('accesses')
export class AccessesController {
    constructor(private readonly recordLogin: RecordLoginService) {}

    @Post()
    @HttpCode(204)
    async record(
        @CurrentProfile() profile: Profile,
        @Body(new ZodValidationPipe(recordAccessSchema)) body: RecordAccessInput,
    ): Promise<void> {
        await this.recordLogin.execute(profile.id, body);
    }
}
