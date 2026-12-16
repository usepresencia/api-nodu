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
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import type { AuthenticatedRequest } from '@/presentation/auth/auth-request.types.js';
import { extractBearerToken } from '@/presentation/auth/bearer-token.js';
import { isPublicRoute } from '@/presentation/auth/is-public-route.js';
import {
    type CanActivate,
    type ExecutionContext,
    Inject,
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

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
        // Token sem empresa (emitido antes da mudança ou de client sem `tenantLogin`) não vale.
        if (!person.tenant) throw new UnauthorizedException('Entre novamente para continuar.');
        const profile = await this.provisioner.execute(
            {
                sub: person.sub,
                firebaseUid: person.firebaseUid,
                email: person.email,
                emailVerified: person.emailVerified,
                name: person.name,
                memberships: person.memberships,
                issuedAt: person.issuedAt,
            },
            person.tenant.id,
        );
        if (profile.isBlocked()) {
            throw new DomainError(
                ErrorCode.ACCESS_NOT_GRANTED,
                'Seu acesso ainda não foi liberado. Fale com o responsável pelo acesso.',
            );
        }
        const tenant = person.tenant;
        const membership = person.memberships.find(item => item.companyId === tenant.id);
        request.profile = profile;
        request.workspace = { id: tenant.id, name: tenant.name || membership?.name || '' };
        request.workspaces = person.memberships.map(item => ({
            id: item.companyId,
            name: item.name,
        }));
        return true;
    }
}
