/**
 * Acesso à empresa autenticada nos controllers.
 *
 * @module current-workspace.decorator
 * @author presencia.com.br
 */
import type { Workspace } from '@/domain/workspace/workspace.js';
import type { AuthenticatedRequest } from '@/presentation/auth/auth-request.types.js';
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

/** Rota sem o guard de autenticação: erro de programação, não de quem chama. */
function authenticated<T>(value: T | undefined): T {
    if (value === undefined) throw new Error('Rota sem autenticação: a empresa não foi definida.');
    return value;
}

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
