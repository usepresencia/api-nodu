/**
 * Contrato de persistência dos produtos. Todo método recebe a empresa (`workspaceId`) como
 * primeiro argumento e só enxerga os produtos dela.
 *
 * @module product.repository.interface
 * @author presencia.com.br
 */
import type { Product } from '@/domain/products/product.js';

/** Token de injeção do `IProductRepository`. */
export const PRODUCT_REPOSITORY = Symbol('IProductRepository');

/** Persistência dos produtos, separados por empresa; um produto nunca é apagado. */
export interface IProductRepository {
    /** Produtos da empresa, na ordem do catálogo. */
    list(workspaceId: string): Promise<Product[]>;
    /** Produto da empresa pelo código, ou nulo. */
    findByCode(workspaceId: string, code: string): Promise<Product | null>;
    /**
     * Grava preço, uso e versão de um produto da empresa.
     *
     * @throws Error se o produto não é da empresa
     */
    save(workspaceId: string, product: Product): Promise<void>;
    /** Cria os produtos do catálogo que a empresa ainda não tem, sem preço e em uso. */
    seedDefaults(workspaceId: string): Promise<void>;
}
