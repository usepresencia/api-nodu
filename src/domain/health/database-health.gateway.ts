/**
 * Contrato da checagem de saúde do banco de dados.
 *
 * @module database-health.gateway
 * @author presencia.com.br
 */

/** Token de injeção do `IDatabaseHealth`. */
export const DATABASE_HEALTH = Symbol('IDatabaseHealth');

/** Confere se o banco responde. */
export interface IDatabaseHealth {
    /** Resolve quando o banco responde; rejeita caso contrário. */
    check(): Promise<void>;
}
