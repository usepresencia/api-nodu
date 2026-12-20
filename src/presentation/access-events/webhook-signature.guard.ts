/**
 * Proteção do webhook com assinatura do corpo original.
 * @module webhook-signature.guard
 * @author presencia.com.br
 */
import { CLOCK, type IClock } from '@/domain/clock.js';
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import {
    Inject,
    Injectable,
    type CanActivate,
    type ExecutionContext,
    type RawBodyRequest,
} from '@nestjs/common';
import type { Request } from 'express';
import { ACCESS_WEBHOOK_SECRET } from './access-events.tokens.js';
import { SIGNATURE_HEADER, verifyWebhookSignature } from './webhook-signature.js';
/** Confere a assinatura do corpo original antes de validar a entrada. */
@Injectable()
export class WebhookSignatureGuard implements CanActivate {
    constructor(
        @Inject(CLOCK) private readonly clock: IClock,
        @Inject(ACCESS_WEBHOOK_SECRET) private readonly secrets: readonly string[],
    ) {}
    canActivate(context: ExecutionContext): boolean {
        const request = context.switchToHttp().getRequest<RawBodyRequest<Request>>();
        const header = request.headers[SIGNATURE_HEADER];
        if (
            !verifyWebhookSignature(
                request.rawBody?.toString('utf8') ?? '',
                typeof header === 'string' ? header : undefined,
                this.secrets,
                this.clock.now(),
            )
        )
            throw new DomainError(ErrorCode.UNAUTHORIZED, 'Assinatura do evento inválida.');
        return true;
    }
}
