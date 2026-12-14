/**
 * Leitura da marcação de rota pública.
 *
 * @module is-public-route
 * @author presencia.com.br
 */
import { IS_PUBLIC_KEY } from '@/infrastructure/auth/public.decorator.js';
import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';

/** Indica se a rota ou o controller estão marcados com `@Public()`. */
export function isPublicRoute(reflector: Reflector, context: ExecutionContext): boolean {
    return (
        reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, [
            context.getHandler(),
            context.getClass(),
        ]) === true
    );
}
