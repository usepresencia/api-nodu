/**
 * Métodos por empresa em memória para testes.
 *
 * @module in-memory-product-method.repository
 * @author presencia.com.br
 */
import type { ProductMethod } from '@/domain/products/product-method.js';
import { catalogCodeInUse } from '@/domain/products/product.errors.js';
import type { IProductMethodRepository } from '@/domain/repositories/product-method.repository.interface.js';
/** Cadastro em memória sem cruzar empresas. */
export class InMemoryProductMethodRepository implements IProductMethodRepository {
    private rows = new Map<string, ProductMethod>();
    list(workspaceId: string): Promise<ProductMethod[]> {
        return Promise.resolve(
            [...this.rows.entries()]
                .filter(([key]) => key.startsWith(workspaceId + '|'))
                .map(([, value]) => ({ ...value })),
        );
    }
    findByCode(workspaceId: string, code: string): Promise<ProductMethod | null> {
        return Promise.resolve(this.rows.get(workspaceId + '|' + code) ?? null);
    }
    lock(workspaceId: string, code: string) {
        return this.findByCode(workspaceId, code);
    }
    insert(workspaceId: string, method: ProductMethod): Promise<void> {
        const key = workspaceId + '|' + method.code;
        if (this.rows.has(key)) throw catalogCodeInUse();
        this.rows.set(key, { ...method });
        return Promise.resolve();
    }
    save(workspaceId: string, method: ProductMethod): Promise<void> {
        const key = workspaceId + '|' + method.code;
        if (!this.rows.has(key)) throw new Error('Método ausente.');
        this.rows.set(key, { ...method });
        return Promise.resolve();
    }
}
