/**
 * Módulo das rotas de administração de usuários.
 *
 * @module users.module
 * @author presencia.com.br
 */
import { ArchiveUserService } from '@/application/users/archive-user.service.js';
import { ListUsersService } from '@/application/users/list-users.service.js';
import { RegisterUserService } from '@/application/users/register-user.service.js';
import { RestoreUserService } from '@/application/users/restore-user.service.js';
import { UpdateUserAccessService } from '@/application/users/update-user-access.service.js';
import { UsersController } from '@/presentation/users/users.controller.js';
import { Module } from '@nestjs/common';

/** Registra o `UsersController` e os casos de uso de administração de usuários. */
@Module({
    controllers: [UsersController],
    providers: [
        ListUsersService,
        RegisterUserService,
        UpdateUserAccessService,
        ArchiveUserService,
        RestoreUserService,
    ],
})
export class UsersModule {}
