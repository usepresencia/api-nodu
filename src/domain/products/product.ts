/**
 * Produto do catálogo da empresa, com preço em centavos inteiros.
 *
 * @module product
 * @author presencia.com.br
 */

/** Tipo de cobrança do produto. */
type ProductKind = 'one_time' | 'monthly';

/** Produto de uma empresa; `priceCents` nulo significa preço ainda não informado. */
export type Product = {
    id: string;
    code: string;
    name: string;
    method: string;
    kind: ProductKind;
    priceCents: number | null;
    active: boolean;
    sortOrder: number;
    version: number;
};
