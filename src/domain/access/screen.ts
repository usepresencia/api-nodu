/**
 * Telas que o administrador pode ocultar de uma pessoa.
 *
 * @module screen
 * @author presencia.com.br
 */

/** Telas ocultáveis: os três painéis, o financeiro e os dashboards. */
export const SCREENS = ['sales', 'operations', 'traffic', 'financial', 'dashboards'] as const;

/** Uma tela ocultável. */
export type Screen = (typeof SCREENS)[number];
