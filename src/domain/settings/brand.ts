/**
 * Marca do workspace.
 *
 * @module brand
 * @author presencia.com.br
 */

/** Nome da agência e contato que aparecem nos materiais. */
export type Brand = { agency: string; contact: string };

/** Marca inicial: o nome do workspace como agência e contato vazio. */
export const defaultBrand = (workspaceName: string): Brand => ({
    agency: workspaceName,
    contact: '',
});
