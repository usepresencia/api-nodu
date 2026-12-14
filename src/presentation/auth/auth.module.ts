/**
 * Módulo de autenticação: verificação do token, provisionamento e guard global.
 *
 * @module auth.module
 * @author presencia.com.br
 */
import { INITIAL_ADMIN_EMAILS } from '@/application/profiles/initial-admins.js';
import { ProvisionProfileService } from '@/application/profiles/provision-profile.service.js';
import type { Env } from '@/config/env.schema.js';
import { AuthenticationGuard } from '@/presentation/auth/authentication.guard.js';
import { PanelAccessGuard } from '@/presentation/auth/panel-access.guard.js';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';

/** Registra os guards globais: autenticação e, depois, painel e financeiro. */
@Module({
    providers: [
        ProvisionProfileService,
        {
            provide: INITIAL_ADMIN_EMAILS,
            useFactory: (config: ConfigService<Env, true>): string | undefined =>
                config.get<Env['INITIAL_ADMIN_EMAILS']>('INITIAL_ADMIN_EMAILS'),
            inject: [ConfigService],
        },
        { provide: APP_GUARD, useClass: AuthenticationGuard },
        { provide: APP_GUARD, useClass: PanelAccessGuard },
    ],
})
export class AuthModule {}
