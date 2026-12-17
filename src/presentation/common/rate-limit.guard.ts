/**
 * Guard global do limite de tentativas por identidade (RNF-005).
 *
 * @module rate-limit.guard
 * @author presencia.com.br
 */
import { CLOCK, type IClock } from '@/domain/clock.js';
import type { AuthenticatedRequest } from '@/presentation/auth/auth-request.types.js';
import { isPublicRoute } from '@/presentation/auth/is-public-route.js';
import { FixedWindowCounter } from '@/presentation/common/fixed-window-counter.js';
import { RateLimitExceededException } from '@/presentation/errors/rate-limit-exceeded.exception.js';
import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

/** Token de injeção da configuração do limite. */
export const RATE_LIMIT = Symbol('RATE_LIMIT');

/** Limite de pedidos por janela. */
export type RateLimitConfig = { limit: number; windowMs: number };

/** Valor de produção: 120 pedidos por minuto por identidade. */
export const DEFAULT_RATE_LIMIT: RateLimitConfig = { limit: 120, windowMs: 60_000 };

/**
 * Conta os pedidos por `empresa:authSub` e recusa o excedente com 429. Rotas `@Public()` e pedidos
 * sem perfil ou empresa não contam.
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
    private readonly counter: FixedWindowCounter;

    constructor(
        private readonly reflector: Reflector,
        @Inject(CLOCK) private readonly clock: IClock,
        @Inject(RATE_LIMIT) config: RateLimitConfig,
    ) {
        this.counter = new FixedWindowCounter(config.limit, config.windowMs);
    }

    canActivate(context: ExecutionContext): boolean {
        if (isPublicRoute(this.reflector, context)) return true;
        const { profile, workspace } = context.switchToHttp().getRequest<AuthenticatedRequest>();
        if (!profile?.authSub || !workspace) return true;
        const result = this.counter.hit(`${workspace.id}:${profile.authSub}`, this.clock.now());
        if (!result.allowed) throw new RateLimitExceededException(result.retryAfterSeconds);
        return true;
    }
}
