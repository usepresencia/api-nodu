/**
 * Contrato de quem valida o access token emitido pelo login central.
 *
 * @module access-token.gateway
 * @author presencia.com.br
 */

/** Token de injeção do `IAccessTokenVerifier`. */
export const ACCESS_TOKEN_VERIFIER = Symbol('IAccessTokenVerifier');

/** Vínculo com uma empresa do produto. */
export type ProductMembership = { companyId: string; role: string; name: string };

/** Pessoa identificada por um access token válido. */
export type VerifiedPerson = {
    sub: string;
    email?: string;
    emailVerified: boolean;
    name?: string;
    /** Empresa do token (`tenant` e `tenantName`), ou nulo se o token não a traz ou ela é inválida. */
    tenant: { id: string; name: string } | null;
    /** Vínculos com a NODU no token (`noduMemberships`): empresa, papel e nome da empresa. */
    memberships: ProductMembership[];
    /** Quando o token foi emitido (`iat`), ou nulo se ele não disser. */
    issuedAt: Date | null;
};

/** Valida o access token e identifica a pessoa. */
export interface IAccessTokenVerifier {
    /** Devolve a pessoa do token ou lança o erro que explica a recusa. */
    verify(token: string): Promise<VerifiedPerson>;
}
