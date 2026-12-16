/**
 * Acesso à empresa autenticada nos controllers.
 *
 * @module current-workspace.decorator
 * @author presencia.com.br
 */
import type {
    AuthenticatedRequest,
    RequestWorkspace,
} from '@/presentation/auth/auth-request.types.js';
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

/** Empresa do token, gravada na requisição pelo `AuthenticationGuard`. */
export const CurrentWorkspace = createParamDecorator(
    (_data: unknown, ctx: ExecutionContext): RequestWorkspace =>
        ctx.switchToHttp().getRequest<AuthenticatedRequest>().workspace as RequestWorkspace,
);

/** Empresas NODU da pessoa (`noduMemberships`), gravadas na requisição pelo guard. */
export const CurrentWorkspaces = createParamDecorator(
    (_data: unknown, ctx: ExecutionContext): RequestWorkspace[] =>
        ctx.switchToHttp().getRequest<AuthenticatedRequest>().workspaces as RequestWorkspace[],
);
