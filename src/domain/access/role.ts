/**
 * Papéis de uma pessoa na NODU.
 *
 * @module role
 * @author presencia.com.br
 */

/** Papéis válidos (legado: admin, comercial, estrategia, performance). */
export const ROLES = ['owner', 'sales', 'strategy', 'performance'] as const;

/** Um papel da NODU; uma pessoa pode ter vários. */
export type Role = (typeof ROLES)[number];

/** Reconhece um papel do produto. */
export const isRole = (value: string | null): value is Role =>
    value !== null && (ROLES as readonly string[]).includes(value);
