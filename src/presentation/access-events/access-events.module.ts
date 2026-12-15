/**
 * Módulo do webhook de eventos de acesso.
 *
 * @module access-events.module
 * @author presencia.com.br
 */
import {
    ApplyAccessEventService,
    NODU_WORKSPACE,
} from '@/application/access/apply-access-event.service.js';
import type { Env } from '@/config/env.schema.js';
import {
    ACCESS_WEBHOOK_SECRET,
    AccessEventsController,
} from '@/presentation/access-events/access-events.controller.js';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Registra o webhook e o caso de uso que aplica os eventos. */
@Module({
    controllers: [AccessEventsController],
    providers: [
        ApplyAccessEventService,
        {
            provide: NODU_WORKSPACE,
            useFactory: (config: ConfigService<Env, true>): string =>
                config.get<Env['NODU_WORKSPACE_ID']>('NODU_WORKSPACE_ID'),
            inject: [ConfigService],
        },
        {
            provide: ACCESS_WEBHOOK_SECRET,
            useFactory: (config: ConfigService<Env, true>): string =>
                config.get<Env['ACCESS_WEBHOOK_SECRET']>('ACCESS_WEBHOOK_SECRET'),
            inject: [ConfigService],
        },
    ],
})
export class AccessEventsModule {}
