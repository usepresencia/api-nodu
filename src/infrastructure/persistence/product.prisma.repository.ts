/**
 * Repositório de produtos sobre o Prisma.
 *
 * @module product.prisma.repository
 * @author presencia.com.br
 */
import { catalogCodeInUse } from '@/domain/products/product.errors.js';
import { isUniqueViolation } from './unique-violation.js';
import { assertUpdatedInWorkspace } from './workspace-ownership.js';

import type { Product } from '@/domain/products/product.js';
import type { IProductRepository } from '@/domain/repositories/product.repository.interface.js';
import { toDomain, toPriceColumn } from '@/infrastructure/persistence/product.prisma.mapper.js';
import type { Prisma } from '@prisma/client';

/** Implementação Prisma do `IProductRepository`; recebe o cliente ou o de uma transação. */
export class ProductPrismaRepository implements IProductRepository {
    constructor(private readonly db: Prisma.TransactionClient) {}

    async list(workspaceId: string): Promise<Product[]> {
        const rows = await this.db.product.findMany({
            where: { workspaceId },
            orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
        });
        return rows.map(toDomain);
    }

    async findByCode(workspaceId: string, code: string): Promise<Product | null> {
        const row = await this.db.product.findUnique({
            where: { workspaceId_code: { workspaceId, code } },
        });
        return row ? toDomain(row) : null;
    }

    async save(workspaceId: string, product: Product): Promise<void> {
        const { count } = await this.db.product.updateMany({
            where: { id: product.id, workspaceId },
            data: {
                priceCents: toPriceColumn(product.priceCents),
                active: product.active,
                version: product.version,
            },
        });
        assertUpdatedInWorkspace(count, 'O produto');
    }

    async insert(workspaceId: string, product: Product): Promise<void> {
        try {
            await this.db.product.create({
                data: { workspaceId, ...product, priceCents: toPriceColumn(product.priceCents) },
            });
        } catch (error) {
            if (isUniqueViolation(error)) throw catalogCodeInUse();
            throw error;
        }
    }
}
