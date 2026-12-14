/**
 * Validação do access token emitido pelo login central.
 *
 * @module access-token.verifier
 * @author presencia.com.br
 */
import type { Env } from '@/config/env.schema.js';
import type { IAccessTokenVerifier } from '@/domain/auth/access-token.gateway.js';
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

/**
 * Verifica assinatura, emissor, audience `api-nodu`, escopo `api`, validade do token e se ele é do
 * mesmo projeto Firebase da API.
 */
@Injectable()
export class AccessTokenVerifier implements IAccessTokenVerifier {
    private readonly logger = new Logger(AccessTokenVerifier.name);
    private readonly check: (token: string) => Promise<AuthenticatedPerson>;
    private readonly firebaseProject: string;

    constructor(config: ConfigService<Env, true>) {
        this.check = createTokenVerifier({
            issuer: config.get('AUTH_ISSUER', { infer: true }),
            audience: AUDIENCE,
            scopes: [SCOPE],
        });
        this.firebaseProject = config.get('FIREBASE_PROJECT_ID', { infer: true });
    }

    /**
     * Valida o token e devolve a pessoa autenticada.
     *
     * @throws UnauthorizedException token recusado; ForbiddenException sem o escopo;
     *   ServiceUnavailableException chaves do login central indisponíveis
     */
    async verify(token: string): Promise<AuthenticatedPerson> {
        const person = await this.check(token).catch((error: unknown) => {
            throw this.refusal(error);
        });
        if (person.firebaseProject !== this.firebaseProject) {
            this.logger.warn('Token de outro projeto do Firebase');
            throw new UnauthorizedException('Entre novamente para continuar.');
        }
        return person;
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
            return new ForbiddenException('Você não tem acesso a esta funcionalidade.');
        }
        return new UnauthorizedException('Entre novamente para continuar.');
    }
}
