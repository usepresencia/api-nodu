/**
 * Módulo da verificação do access token do login central.
 *
 * @module access-token.module
 * @author presencia.com.br
 */
import { ACCESS_TOKEN_VERIFIER } from '@/domain/auth/access-token.gateway.js';
import { AccessTokenVerifier } from '@/infrastructure/auth/access-token.verifier.js';
import { Global, Module } from '@nestjs/common';

/** Disponibiliza o `IAccessTokenVerifier` para os guards. */
@Global()
@Module({
    providers: [{ provide: ACCESS_TOKEN_VERIFIER, useClass: AccessTokenVerifier }],
    exports: [ACCESS_TOKEN_VERIFIER],
})
export class AccessTokenModule {}
