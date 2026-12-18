/**
 * Persistência transacional do cadastro de métodos.
 *
 * @module product-method.prisma.repository
 * @author presencia.com.br
 */
import type { ProductMethod } from '@/domain/products/product-method.js';
import { catalogCodeInUse } from '@/domain/products/product.errors.js';
import type { IProductMethodRepository } from '@/domain/repositories/product-method.repository.interface.js';
import type { Prisma } from '@prisma/client';
import { toDomain, toPersistence } from './product-method.prisma.mapper.js';
import { isUniqueViolation } from './unique-violation.js';
import { assertUpdatedInWorkspace } from './workspace-ownership.js';
/** Implementação transacional do cadastro de métodos. */
export class ProductMethodPrismaRepository implements IProductMethodRepository {
    constructor(private readonly db: Prisma.TransactionClient) {}
    async list(workspaceId: string): Promise<ProductMethod[]> {
        const rows = await this.db.productMethod.findMany({
            where: { workspaceId },
            orderBy: { code: 'asc' },
        });
        return rows.map(toDomain);
    }
    async findByCode(workspaceId: string, code: string): Promise<ProductMethod | null> {
        const row = await this.db.productMethod.findUnique({
            where: { workspaceId_code: { workspaceId, code } },
        });
        return row ? toDomain(row) : null;
    }
    async lock(workspaceId: string, code: string): Promise<ProductMethod | null> {
        await this.db
            .$queryRaw`SELECT id FROM product_methods WHERE workspace_id = ${workspaceId}::uuid AND code = ${code} FOR UPDATE`;
        return this.findByCode(workspaceId, code);
    }
    async insert(workspaceId: string, method: ProductMethod): Promise<void> {
        try {
            await this.db.productMethod.create({ data: toPersistence(workspaceId, method) });
        } catch (error) {
            if (isUniqueViolation(error)) throw catalogCodeInUse();
            throw error;
        }
    }
    async save(workspaceId: string, method: ProductMethod): Promise<void> {
        const { count } = await this.db.productMethod.updateMany({
            where: { workspaceId, id: method.id, code: method.code },
            data: { name: method.name, active: method.active },
        });
        assertUpdatedInWorkspace(count, 'O método');
    }
}
