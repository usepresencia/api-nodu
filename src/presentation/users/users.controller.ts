/**
 * Rotas de administração de usuários, só para administradores.
 *
 * @module users.controller
 * @author presencia.com.br
 */
import { ArchiveUserService } from '@/application/users/archive-user.service.js';
import { ListUsersService } from '@/application/users/list-users.service.js';
import { RegisterUserService } from '@/application/users/register-user.service.js';
import { RestoreUserService } from '@/application/users/restore-user.service.js';
import { UpdateUserAccessService } from '@/application/users/update-user-access.service.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { CurrentProfile } from '@/presentation/auth/current-profile.decorator.js';
import { RequireRoles } from '@/presentation/auth/require-roles.decorator.js';
import { ZodValidationPipe } from '@/presentation/pipes/zod-validation.pipe.js';
import { toUserResponse, type UserResponse } from '@/presentation/users/users.mapper.js';
import {
    type ListUsersQuery,
    listUsersQuerySchema,
    type RegisterUserInput,
    registerUserSchema,
    type UpdateUserAccessInput,
    updateUserAccessSchema,
    userIdSchema,
} from '@/presentation/users/users.schemas.js';
import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';

const idPipe = new ZodValidationPipe(userIdSchema);

/** `/users`: listar, cadastrar, editar acessos, arquivar e restaurar. */
@Controller('users')
@RequireRoles('admin')
export class UsersController {
    constructor(
        private readonly listUsers: ListUsersService,
        private readonly registerUser: RegisterUserService,
        private readonly updateUserAccess: UpdateUserAccessService,
        private readonly archiveUser: ArchiveUserService,
        private readonly restoreUser: RestoreUserService,
    ) {}

    @Get()
    async list(
        @Query(new ZodValidationPipe(listUsersQuerySchema)) query: ListUsersQuery,
    ): Promise<{ users: UserResponse[]; activeCount: number }> {
        const { users, activeCount } = await this.listUsers.execute({ archived: query.archived });
        return { users: users.map(toUserResponse), activeCount };
    }

    @Post()
    async register(
        @CurrentProfile() actor: Profile,
        @Body(new ZodValidationPipe(registerUserSchema)) body: RegisterUserInput,
    ): Promise<UserResponse> {
        return toUserResponse(await this.registerUser.execute(actor.id, body));
    }

    @Patch(':id')
    async update(
        @CurrentProfile() actor: Profile,
        @Param('id', idPipe) id: string,
        @Body(new ZodValidationPipe(updateUserAccessSchema)) body: UpdateUserAccessInput,
    ): Promise<UserResponse> {
        return toUserResponse(await this.updateUserAccess.execute(actor.id, id, body));
    }

    @Post(':id/archive')
    @HttpCode(200)
    async archive(
        @CurrentProfile() actor: Profile,
        @Param('id', idPipe) id: string,
    ): Promise<UserResponse> {
        return toUserResponse(await this.archiveUser.execute(actor.id, id));
    }

    @Post(':id/restore')
    @HttpCode(200)
    async restore(
        @CurrentProfile() actor: Profile,
        @Param('id', idPipe) id: string,
    ): Promise<UserResponse> {
        return toUserResponse(await this.restoreUser.execute(actor.id, id));
    }
}
