/**
 * Caso de uso do catálogo de produtos da empresa.
 *
 * @module create-product.service
 * @author presencia.com.br
 */
import { auditOf } from '@/domain/audit/audit-entry.js';
import { parseOrThrow } from '@/domain/errors/parse-or-throw.js';
import { createProductSchema } from '@/domain/products/catalog.schemas.js';
import { invalidProductMethod } from '@/domain/products/product.errors.js';
import type { Product } from '@/domain/products/product.js';
import { UNIT_OF_WORK, type IUnitOfWork } from '@/domain/repositories/unit-of-work.interface.js';
import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
/** Cria produto validando o método da mesma empresa sob lock. */
@Injectable()
export class CreateProductService {
    constructor(@Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork) {}
    async execute(workspaceId: string, actorId: string, input: unknown): Promise<Product> {
        const metadata = parseOrThrow(createProductSchema, input);
        return this.unitOfWork.run(async repos => {
            const method = await repos.productMethods.lock(workspaceId, metadata.method);
            if (!method?.active) throw invalidProductMethod();
            const product = {
                id: randomUUID(),
                ...metadata,
                priceCents: null,
                active: true,
                version: 0,
            };
            await repos.products.insert(workspaceId, product);
            await repos.audit.append(
                workspaceId,
                auditOf({
                    actorId,
                    origin: 'user',
                    entity: 'product',
                    entityId: product.id,
                    before: null,
                    after: product,
                }),
            );
            return product;
        });
    }
}
