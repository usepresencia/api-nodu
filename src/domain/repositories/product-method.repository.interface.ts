/**
 * Contrato do catálogo de produtos da empresa.
 *
 * @module product-method.repository.interface
 * @author presencia.com.br
 */
import type { ProductMethod } from '@/domain/products/product-method.js';
/** Token do cadastro de métodos. */
export const PRODUCT_METHOD_REPOSITORY = Symbol('IProductMethodRepository');
/** Persistência dos métodos por empresa. */
export interface IProductMethodRepository {
    /** Lista ativos e inativos. */
    list(workspaceId: string): Promise<ProductMethod[]>;
    /** Localiza pelo código. */
    findByCode(workspaceId: string, code: string): Promise<ProductMethod | null>;
    /** Insere sem sobrescrever código existente. */
    insert(workspaceId: string, method: ProductMethod): Promise<void>;
    /** Trava o método para alteração ou criação de produto. */
    lock(workspaceId: string, code: string): Promise<ProductMethod | null>;
    /** Atualiza nome e situação, preservando código. */
    save(workspaceId: string, method: ProductMethod): Promise<void>;
}
