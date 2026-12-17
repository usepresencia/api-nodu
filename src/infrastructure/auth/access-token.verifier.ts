/**
 * Validação do access token emitido pelo login central.
 *
 * @module access-token.verifier
 * @author presencia.com.br
 */
import type { Env } from '@/config/env.schema.js';
import type { IAccessTokenVerifier, VerifiedPerson } from '@/domain/auth/access-token.gateway.js';
import { FORBIDDEN_MESSAGE } from '@/domain/errors/domain-error.js';
import { parseWorkspaceId } from '@/domain/workspace/workspace-id.js';
import { membershipsFrom } from '@/infrastructure/auth/memberships-claim.js';
import {
    ForbiddenException,
    Injectable,
    Logger,
    ServiceUnavailableException,
    UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTokenVerifier, TokenError, type AuthenticatedPerson } from '@usepresencia/auth/api';

const AUDIENCE = 'api-nodu';
const SCOPE = 'api';

/** Empresa das claims `tenant` (UUID v4) e `tenantName`; nulo sem `tenant` válido. */
function tenantFrom(claims: Readonly<Record<string, unknown>>): VerifiedPerson['tenant'] {
    const id = parseWorkspaceId(claims.tenant);
    if (!id) return null;
    const name = claims.tenantName;
    return { id, name: typeof name === 'string' ? name : '' };
}

/**
 * Verifica assinatura, emissor, audience `api-nodu`, escopo `api` e validade do token, e lê os
 * vínculos com a NODU que ele traz.
 */
@Injectable()
export class AccessTokenVerifier implements IAccessTokenVerifier {
    private readonly logger = new Logger(AccessTokenVerifier.name);
    private readonly check: (token: string) => Promise<AuthenticatedPerson>;

    constructor(config: ConfigService<Env, true>) {
        this.check = createTokenVerifier({
            issuer: config.get('AUTH_ISSUER', { infer: true }),
            audience: AUDIENCE,
            scopes: [SCOPE],
        });
    }

    /**
     * Valida o token e devolve a pessoa autenticada.
     *
     * @throws UnauthorizedException token recusado; ForbiddenException sem o escopo;
     *   ServiceUnavailableException chaves do login central indisponíveis
     */
    async verify(token: string): Promise<VerifiedPerson> {
        const person = await this.check(token).catch((error: unknown) => {
            throw this.refusal(error);
        });
        return {
            sub: person.sub,
            firebaseUid: person.firebaseUid,
            email: person.email,
            emailVerified: person.emailVerified,
            name: person.name,
            tenant: tenantFrom(person.claims),
            memberships: membershipsFrom(person.claims),
            issuedAt:
                typeof person.claims.iat === 'number' ? new Date(person.claims.iat * 1000) : null,
        };
    }

    private refusal(error: unknown): unknown {
        if (!(error instanceof TokenError)) return error;
        this.logger.warn(`Token recusado: ${error.code}`);
        if (error.code === 'KEYS_UNAVAILABLE') {
            return new ServiceUnavailableException(
                'Não foi possível verificar o acesso. Tente novamente.',
            );
        }
        if (error.code === 'INSUFFICIENT_SCOPE') {
            return new ForbiddenException(FORBIDDEN_MESSAGE);
        }
        return new UnauthorizedException('Entre novamente para continuar.');
    }
}
