/**
 * Entrada HTTP dos eventos assinados de acesso.
 * @module access-events.controller
 * @author presencia.com.br
 */
import { ApplyAccessEventService } from '@/application/access/apply-access-event.service.js';
import type { AccessEvent } from '@/domain/access/access-event.js';
import { Public } from '@/presentation/auth/public.decorator.js';
import { ZodValidationPipe } from '@/presentation/pipes/zod-validation.pipe.js';
import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { accessEventSchema } from './access-events.schemas.js';
import { WebhookSignatureGuard } from './webhook-signature.guard.js';
/** Recebe eventos assinados e responde sem corpo. */
@Controller('access-events')
export class AccessEventsController {
    constructor(private readonly events: ApplyAccessEventService) {}
    @Public()
    @Post()
    @HttpCode(204)
    @UseGuards(WebhookSignatureGuard)
    async receive(
        @Body(new ZodValidationPipe(accessEventSchema)) event: AccessEvent,
    ): Promise<void> {
        await this.events.apply(event);
    }
}
