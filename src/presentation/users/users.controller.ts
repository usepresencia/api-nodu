/**
 * Rotas de administração de usuários, só para proprietários.
 *
 * @module users.controller
 * @author presencia.com.br
 */
import { ArchiveUserService } from '@/application/users/archive-user.service.js';
import { ListUsersService } from '@/application/users/list-users.service.js';
import { RestoreUserService } from '@/application/users/restore-user.service.js';
import { UpdateUserAccessService } from '@/application/users/update-user-access.service.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import type { RequestWorkspace } from '@/presentation/auth/auth-request.types.js';
import { CurrentProfile } from '@/presentation/auth/current-profile.decorator.js';
import { CurrentWorkspace } from '@/presentation/auth/current-workspace.decorator.js';
import { RequireRoles } from '@/presentation/auth/require-roles.decorator.js';
import { ZodValidationPipe } from '@/presentation/pipes/zod-validation.pipe.js';
import { toUserResponse, type UserResponse } from '@/presentation/users/users.mapper.js';
import {
    type ListUsersQuery,
    listUsersQuerySchema,
    type UpdateUserAccessInput,
    updateUserAccessSchema,
    userIdSchema,
} from '@/presentation/users/users.schemas.js';
import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';

const idPipe = new ZodValidationPipe(userIdSchema);

/** `/users`: listar, editar acessos, arquivar e restaurar; quem entra vem do login central. */
@Controller('users')
@RequireRoles('owner')
export class UsersController {
    constructor(
        private readonly listUsers: ListUsersService,
        private readonly updateUserAccess: UpdateUserAccessService,
        private readonly archiveUser: ArchiveUserService,
        private readonly restoreUser: RestoreUserService,
    ) {}

    @Get()
    async list(
        @CurrentWorkspace() workspace: RequestWorkspace,
        @Query(new ZodValidationPipe(listUsersQuerySchema)) query: ListUsersQuery,
    ): Promise<{ users: UserResponse[]; activeCount: number }> {
        const { users, activeCount } = await this.listUsers.execute(workspace.id, {
            archived: query.archived,
        });
        return { users: users.map(toUserResponse), activeCount };
    }

    @Patch(':id')
    async update(
        @CurrentWorkspace() workspace: RequestWorkspace,
        @CurrentProfile() actor: Profile,
        @Param('id', idPipe) id: string,
        @Body(new ZodValidationPipe(updateUserAccessSchema)) body: UpdateUserAccessInput,
    ): Promise<UserResponse> {
        return toUserResponse(
            await this.updateUserAccess.execute(workspace.id, actor.id, id, body),
        );
    }

    @Post(':id/archive')
    @HttpCode(200)
    async archive(
        @CurrentWorkspace() workspace: RequestWorkspace,
        @CurrentProfile() actor: Profile,
        @Param('id', idPipe) id: string,
    ): Promise<UserResponse> {
        return toUserResponse(await this.archiveUser.execute(workspace.id, actor.id, id));
    }

    @Post(':id/restore')
    @HttpCode(200)
    async restore(
        @CurrentWorkspace() workspace: RequestWorkspace,
        @CurrentProfile() actor: Profile,
        @Param('id', idPipe) id: string,
    ): Promise<UserResponse> {
        return toUserResponse(await this.restoreUser.execute(workspace.id, actor.id, id));
    }
}
