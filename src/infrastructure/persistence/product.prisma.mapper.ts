/**
 * Conversão entre a linha `products` do Prisma e o produto do domínio.
 *
 * @module product.prisma.mapper
 * @author presencia.com.br
 */
import type { Product } from '@/domain/products/product.js';
import type { Product as ProductRow } from '@prisma/client';

/** Converte a linha do banco no produto, com o preço de `bigint` para `number`. */
export function toDomain(row: ProductRow): Product {
    return {
        id: row.id,
        code: row.code,
        name: row.name,
        method: row.method,
        kind: row.kind,
        priceCents: row.priceCents === null ? null : Number(row.priceCents),
        active: row.active,
        sortOrder: row.sortOrder,
        version: row.version,
    };
}

/** Preço em centavos do domínio para a coluna `bigint`. */
export function toPriceColumn(priceCents: number | null): bigint | null {
    return priceCents === null ? null : BigInt(priceCents);
}
