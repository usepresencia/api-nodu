/**
 * Módulo do webhook de eventos de acesso.
 *
 * @module access-events.module
 * @author presencia.com.br
 */
import { ApplyAccessEventService } from '@/application/access/apply-access-event.service.js';
import type { Env } from '@/config/env.schema.js';
import { AccessEventsController } from '@/presentation/access-events/access-events.controller.js';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ACCESS_WEBHOOK_SECRET } from './access-events.tokens.js';
import { WebhookSignatureGuard } from './webhook-signature.guard.js';

/** Registra o webhook e o caso de uso que aplica os eventos. */
@Module({
    controllers: [AccessEventsController],
    providers: [
        ApplyAccessEventService,
        WebhookSignatureGuard,
        {
            provide: ACCESS_WEBHOOK_SECRET,
            useFactory: (config: ConfigService<Env, true>): string[] => {
                const previous = config.get<Env['ACCESS_WEBHOOK_SECRET_PREVIOUS']>(
                    'ACCESS_WEBHOOK_SECRET_PREVIOUS',
                );
                const current = config.get<Env['ACCESS_WEBHOOK_SECRET']>('ACCESS_WEBHOOK_SECRET');
                return previous ? [current, previous] : [current];
            },
            inject: [ConfigService],
        },
    ],
})
export class AccessEventsModule {}
