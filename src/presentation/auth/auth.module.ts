/**
 * Módulo de autenticação: verificação do token, provisionamento e guard global.
 *
 * @module auth.module
 * @author presencia.com.br
 */
import { ProvisionProfileService } from '@/application/profiles/provision-profile.service.js';
import { AuthenticationGuard } from '@/presentation/auth/authentication.guard.js';
import { PanelAccessGuard } from '@/presentation/auth/panel-access.guard.js';
import {
    DEFAULT_RATE_LIMIT,
    RATE_LIMIT,
    RateLimitGuard,
} from '@/presentation/common/rate-limit.guard.js';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';

/** Registra os guards globais: autenticação, limite de tentativas e, depois, painel e financeiro. */
@Module({
    providers: [
        ProvisionProfileService,
        { provide: APP_GUARD, useClass: AuthenticationGuard },
        { provide: RATE_LIMIT, useValue: DEFAULT_RATE_LIMIT },
        { provide: APP_GUARD, useClass: RateLimitGuard },
        { provide: APP_GUARD, useClass: PanelAccessGuard },
    ],
})
export class AuthModule {}
