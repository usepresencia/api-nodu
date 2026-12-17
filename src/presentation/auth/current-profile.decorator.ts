/**
 * Acesso ao perfil autenticado nos controllers.
 *
 * @module current-profile.decorator
 * @author presencia.com.br
 */
import type { Profile } from '@/domain/profiles/profile.entity.js';
import type { AuthenticatedRequest } from '@/presentation/auth/auth-request.types.js';
import { authenticated } from '@/presentation/auth/authenticated.js';
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

/** Perfil gravado na requisição pelo `AuthenticationGuard`. */
export const CurrentProfile = createParamDecorator(
    (_data: unknown, ctx: ExecutionContext): Profile =>
        authenticated(ctx.switchToHttp().getRequest<AuthenticatedRequest>().profile),
);
