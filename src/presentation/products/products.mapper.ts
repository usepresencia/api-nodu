/**
 * Conversão do produto para a resposta da API.
 *
 * @module products.mapper
 * @author presencia.com.br
 */
import type { Product } from '@/domain/products/product.js';

/** Produto como a API devolve. */
export type ProductResponse = Omit<Product, 'id'>;

/** Resposta do produto, sem o id interno. */
export function toProductResponse({ id: _id, ...product }: Product): ProductResponse {
    return product;
}
