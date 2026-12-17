/**
 * Guard global que exige o access token e grava o perfil na requisição.
 *
 * @module authentication.guard
 * @author presencia.com.br
 */
import { ProvisionProfileService } from '@/application/profiles/provision-profile.service.js';
import {
    ACCESS_TOKEN_VERIFIER,
    type IAccessTokenVerifier,
} from '@/domain/auth/access-token.gateway.js';
import { sessionExpired } from '@/domain/auth/auth.errors.js';
import type { AuthenticatedRequest } from '@/presentation/auth/auth-request.types.js';
import { extractBearerToken } from '@/presentation/auth/bearer-token.js';
import { isPublicRoute } from '@/presentation/auth/is-public-route.js';
import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { currentWorkspace, workspacesOf } from './request-workspaces.js';

/**
 * Autentica toda rota que não seja `@Public()`, exige a empresa (`tenant`) no token e barra perfil
 * inativo ou arquivado.
 */
@Injectable()
export class AuthenticationGuard implements CanActivate {
    constructor(
        private readonly reflector: Reflector,
        @Inject(ACCESS_TOKEN_VERIFIER) private readonly verifier: IAccessTokenVerifier,
        private readonly provisioner: ProvisionProfileService,
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        if (isPublicRoute(this.reflector, context)) return true;
        const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
        const person = await this.verifier.verify(
            extractBearerToken(request.headers.authorization),
        );
        if (!person.tenant) throw sessionExpired();
        const profile = await this.provisioner.execute(person, person.tenant.id);
        request.profile = profile;
        request.workspace = currentWorkspace(person);
        request.workspaces = workspacesOf(person);
        return true;
    }
}
