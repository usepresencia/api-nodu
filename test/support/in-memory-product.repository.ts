/**
 * Produtos em memória para os testes unitários.
 *
 * @module in-memory-product.repository
 * @author presencia.com.br
 */
import { PRODUCT_CATALOG } from '@/domain/products/product-catalog.js';
import type { Product } from '@/domain/products/product.js';
import type { IProductRepository } from '@/domain/repositories/product.repository.interface.js';
import { randomUUID } from 'node:crypto';

/** Produtos por empresa e código; a semente segue o catálogo, sem preço e em uso. */
export class InMemoryProductRepository implements IProductRepository {
    private rows = new Map<string, { workspaceId: string; product: Product }>();

    list(workspaceId: string): Promise<Product[]> {
        return Promise.resolve(
            [...this.rows.values()]
                .filter(row => row.workspaceId === workspaceId)
                .map(row => ({ ...row.product }))
                .sort((a, b) => a.sortOrder - b.sortOrder),
        );
    }

    findByCode(workspaceId: string, code: string): Promise<Product | null> {
        const row = this.rows.get(`${workspaceId}|${code}`);
        return Promise.resolve(row ? { ...row.product } : null);
    }

    save(workspaceId: string, product: Product): Promise<void> {
        const row = this.rows.get(`${workspaceId}|${product.code}`);
        if (row?.product.id !== product.id) {
            throw new Error('O produto não pertence à empresa informada.');
        }
        this.rows.set(`${workspaceId}|${product.code}`, { workspaceId, product: { ...product } });
        return Promise.resolve();
    }

    seedDefaults(workspaceId: string): Promise<void> {
        for (const entry of PRODUCT_CATALOG) {
            const key = `${workspaceId}|${entry.code}`;
            if (this.rows.has(key)) continue;
            this.rows.set(key, {
                workspaceId,
                product: { ...entry, id: randomUUID(), priceCents: null, active: true, version: 0 },
            });
        }
        return Promise.resolve();
    }
}
