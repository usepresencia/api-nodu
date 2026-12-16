/**
 * Rota de nomes de perfis, usada para mostrar a autoria de registros.
 *
 * @module profile-names.controller
 * @author presencia.com.br
 */
import { ListProfileNamesService } from '@/application/profiles/list-profile-names.service.js';
import type { RequestWorkspace } from '@/presentation/auth/auth-request.types.js';
import { CurrentWorkspace } from '@/presentation/auth/current-workspace.decorator.js';
import { ZodValidationPipe } from '@/presentation/pipes/zod-validation.pipe.js';
import {
    type ProfileNamesQuery,
    profileNamesQuerySchema,
} from '@/presentation/profiles/profile-names.schemas.js';
import { Controller, Get, Query } from '@nestjs/common';

/** `GET /profiles/names?ids=...`: só id e nome, para qualquer pessoa logada. */
@Controller('profiles')
export class ProfileNamesController {
    constructor(private readonly listProfileNames: ListProfileNamesService) {}

    @Get('names')
    names(
        @CurrentWorkspace() workspace: RequestWorkspace,
        @Query(new ZodValidationPipe(profileNamesQuerySchema)) query: ProfileNamesQuery,
    ) {
        return this.listProfileNames.execute(workspace.id, query.ids);
    }
}
