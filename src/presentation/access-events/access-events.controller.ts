/**
 * Webhook dos eventos de acesso do login central.
 *
 * @module access-events.controller
 * @author presencia.com.br
 */
import { ApplyAccessEventService } from '@/application/access/apply-access-event.service.js';
import type { AccessEvent } from '@/domain/access/access-event.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { accessEventSchema } from '@/presentation/access-events/access-events.schemas.js';
import {
    SIGNATURE_HEADER,
    verifyWebhookSignature,
} from '@/presentation/access-events/webhook-signature.js';
import { Public } from '@/presentation/auth/public.decorator.js';
import { ZodValidationPipe } from '@/presentation/pipes/zod-validation.pipe.js';
import { Controller, HttpCode, Inject, Post, type RawBodyRequest, Req } from '@nestjs/common';
import type { Request } from 'express';

/** Token de injeção dos segredos aceitos no webhook (`ACCESS_WEBHOOK_SECRET` e o anterior, se houver). */
export const ACCESS_WEBHOOK_SECRET = Symbol('ACCESS_WEBHOOK_SECRET');

const bodyPipe = new ZodValidationPipe(accessEventSchema);

/**
 * Recebe `POST /api/v1/access-events`, fora do login: a assinatura sobre o corpo cru é conferida
 * antes de qualquer leitura. Responde 204 para evento aplicado, repetido, antigo ou de outro
 * produto, para o auth não tentar de novo.
 */
@Controller('access-events')
export class AccessEventsController {
    constructor(
        private readonly events: ApplyAccessEventService,
        @Inject(CLOCK) private readonly clock: IClock,
        @Inject(ACCESS_WEBHOOK_SECRET) private readonly secrets: readonly string[],
    ) {}

    @Public()
    @Post()
    @HttpCode(204)
    async receive(@Req() request: RawBodyRequest<Request>): Promise<void> {
        const raw = request.rawBody?.toString('utf8') ?? '';
        const header = request.headers[SIGNATURE_HEADER];
        const signature = typeof header === 'string' ? header : undefined;
        if (!verifyWebhookSignature(raw, signature, this.secrets, this.clock.now())) {
            throw new DomainError(ErrorCode.UNAUTHORIZED, 'Assinatura do evento inválida.');
        }
        let body: unknown;
        try {
            body = JSON.parse(raw);
        } catch {
            body = undefined;
        }
        await this.events.apply(bodyPipe.transform(body, { type: 'body' }) as AccessEvent);
    }
}
