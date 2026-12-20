/**
 * Painéis da NODU e níveis de acesso a cada um.
 *
 * @module panel
 * @author presencia.com.br
 */

/** Painéis: Comercial, Operacional e Tráfego pago. */
export const PANELS = ['sales', 'operations', 'traffic'] as const;

/** Um dos painéis da NODU. */
export type Panel = (typeof PANELS)[number];

/** Nível de acesso a um painel: completo ou só leitura. */
export type AccessLevel = 'full' | 'read';
