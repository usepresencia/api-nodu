/**
 * Módulo de autenticação: verificação do token, provisionamento e guard global.
 *
 * @module auth.module
 * @author presencia.com.br
 */
import { ProvisionProfileService } from '@/application/profiles/provision-profile.service.js';
import { AuthenticationGuard } from '@/presentation/auth/authentication.guard.js';
import { PanelAccessGuard } from '@/presentation/auth/panel-access.guard.js';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';

/** Registra os guards globais: autenticação e, depois, painel e financeiro. */
@Module({
    providers: [
        ProvisionProfileService,
        { provide: APP_GUARD, useClass: AuthenticationGuard },
        { provide: APP_GUARD, useClass: PanelAccessGuard },
    ],
})
export class AuthModule {}
