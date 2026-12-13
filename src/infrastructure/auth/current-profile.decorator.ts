/**
 * Acesso ao perfil autenticado nos controllers.
 *
 * @module current-profile.decorator
 * @author presencia.com.br
 */
import type { Profile } from '@/domain/profiles/profile.entity.js';
import type { AuthenticatedRequest } from '@/infrastructure/auth/auth-request.types.js';
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

/** Perfil gravado na requisição pelo `AuthenticationGuard`. */
export const CurrentProfile = createParamDecorator(
    (_data: unknown, ctx: ExecutionContext): Profile =>
        ctx.switchToHttp().getRequest<AuthenticatedRequest>().profile as Profile,
);
