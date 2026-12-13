/**
 * Guard global que exige o access token e grava o perfil na requisição.
 *
 * @module authentication.guard
 * @author presencia.com.br
 */
import { ProvisionProfileService } from '@/application/profiles/provision-profile.service.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { AccessTokenVerifier } from '@/infrastructure/auth/access-token.verifier.js';
import type { AuthenticatedRequest } from '@/infrastructure/auth/auth-request.types.js';
import { extractBearerToken } from '@/infrastructure/auth/bearer-token.js';
import { isPublicRoute } from '@/infrastructure/auth/is-public-route.js';
import { CodedHttpException } from '@/presentation/errors/exception-classifier.js';
import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

/** Autentica toda rota que não seja `@Public()` e barra perfil inativo ou arquivado. */
@Injectable()
export class AuthenticationGuard implements CanActivate {
    constructor(
        private readonly reflector: Reflector,
        private readonly verifier: AccessTokenVerifier,
        private readonly provisioner: ProvisionProfileService,
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        if (isPublicRoute(this.reflector, context)) return true;
        const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
        const person = await this.verifier.verify(
            extractBearerToken(request.headers.authorization),
        );
        const profile = await this.provisioner.execute({
            sub: person.sub,
            email: person.email,
            emailVerified: person.emailVerified,
            name: person.name,
        });
        if (profile.isBlocked()) {
            throw new CodedHttpException(
                403,
                ErrorCode.ACCESS_NOT_GRANTED,
                'Seu acesso ainda não foi liberado. Fale com o administrador.',
            );
        }
        request.profile = profile;
        return true;
    }
}
