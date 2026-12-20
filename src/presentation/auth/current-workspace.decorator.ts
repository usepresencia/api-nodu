/**
 * Acesso à empresa autenticada nos controllers.
 *
 * @module current-workspace.decorator
 * @author presencia.com.br
 */
import type { Workspace } from '@/domain/workspace/workspace.js';
import type { AuthenticatedRequest } from '@/presentation/auth/auth-request.types.js';
import { authenticated } from '@/presentation/auth/authenticated.js';
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

/** Empresa do token, gravada na requisição pelo `AuthenticationGuard`. */
export const CurrentWorkspace = createParamDecorator(
    (_data: unknown, ctx: ExecutionContext): Workspace =>
        authenticated(ctx.switchToHttp().getRequest<AuthenticatedRequest>().workspace),
);

/** Empresas NODU da pessoa (`noduMemberships`), gravadas na requisição pelo guard. */
export const CurrentWorkspaces = createParamDecorator(
    (_data: unknown, ctx: ExecutionContext): Workspace[] =>
        authenticated(ctx.switchToHttp().getRequest<AuthenticatedRequest>().workspaces),
);
