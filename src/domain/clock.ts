/**
 * Contrato do relógio usado pelos casos de uso.
 *
 * @module clock
 * @author presencia.com.br
 */

/** Token de injeção do `IClock`. */
export const CLOCK = Symbol('IClock');

/** Fonte do instante atual, substituível nos testes. */
export interface IClock {
    /** Instante atual. */
    now(): Date;
}
