/**
 * Recurso versionado dos produtos da empresa: preço e uso.
 *
 * @module product-resource
 * @author presencia.com.br
 */
import type { VersionedResource } from '@/application/versions/versioned-subject.js';
import { auditOf } from '@/domain/audit/audit-entry.js';
import {
    DEFAULT_PRODUCT_VALUE,
    parseProductValue,
    type ProductValue,
} from '@/domain/products/product-value.js';
import type { Product } from '@/domain/products/product.js';

const snapshot = (product: Product) => ({
    code: product.code,
    name: product.name,
    priceCents: product.priceCents,
    active: product.active,
});

/**
 * Recurso dos produtos: o produto existe só na empresa que o tem; valor nulo grava o padrão na
 * linha, sem apagá-la. Toda gravação (inclusive a restauração) valida o valor.
 */
export const PRODUCT_RESOURCE: VersionedResource<{ kind: 'product'; code: string }> = {
    writers: () => ['owner'],

    async current(repos, workspaceId, subject) {
        const product = await repos.products.findByCode(workspaceId, subject.code);
        if (!product) return null;
        const value: ProductValue = { priceCents: product.priceCents, active: product.active };
        return { version: product.version, value };
    },

    defaultValue: () => Promise.resolve(DEFAULT_PRODUCT_VALUE),

    async write(repos, workspaceId, subject, value, actorId, version) {
        const product = await repos.products.findByCode(workspaceId, subject.code);
        if (!product) throw new Error('O produto não existe na empresa.');
        const next = value === null ? DEFAULT_PRODUCT_VALUE : parseProductValue(value);
        await repos.products.save(workspaceId, { ...product, ...next, version });
        const audit = auditOf({
            actorId,
            origin: 'user',
            entity: 'product',
            entityId: product.id,
            before: snapshot(product),
            after: { code: product.code, name: product.name, ...next },
        });
        return { audit, value: value === null ? null : next };
    },
};
