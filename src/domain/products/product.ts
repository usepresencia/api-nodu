/**
 * Produto do catálogo da empresa, com preço em centavos inteiros.
 *
 * @module product
 * @author presencia.com.br
 */

/** Métodos de trabalho que um produto amarra. */
export const PRODUCT_METHODS = ['pulso', 'prova', 'avulso'] as const;

/** Método de trabalho do produto. */
export type ProductMethod = (typeof PRODUCT_METHODS)[number];

/** Tipos de cobrança: venda única ou mensalidade. */
export const PRODUCT_KINDS = ['one_time', 'monthly'] as const;

/** Tipo de cobrança do produto. */
export type ProductKind = (typeof PRODUCT_KINDS)[number];

/** Produto de uma empresa; `priceCents` nulo significa preço ainda não informado. */
export type Product = {
    id: string;
    code: string;
    name: string;
    method: ProductMethod;
    kind: ProductKind;
    priceCents: number | null;
    active: boolean;
    sortOrder: number;
    version: number;
};
