/**
 * Contrato de quem registra as pessoas como membros do produto NODU no login central.
 *
 * @module product-membership.gateway
 * @author presencia.com.br
 */
import type { Role } from '@/domain/access/role.js';

/** Token de injeção do `IProductMembership`. */
export const PRODUCT_MEMBERSHIP = Symbol('IProductMembership');

/** Membros do produto NODU, lidos pelo login central para a tela de produtos. */
export interface IProductMembership {
    /** Grava a pessoa como membro com o papel informado, ou a tira da lista quando o papel é nulo. */
    sync(firebaseUid: string, role: Role | null): Promise<void>;
}
