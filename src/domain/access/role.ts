/**
 * Papéis de uma pessoa na NODU.
 *
 * @module role
 * @author presencia.com.br
 */

/** Papéis válidos (legado: admin, comercial, estrategia, performance). */
export const ROLES = ['admin', 'sales', 'strategy', 'performance'] as const;

/** Um papel da NODU; uma pessoa pode ter vários. */
export type Role = (typeof ROLES)[number];
