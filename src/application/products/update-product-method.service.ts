/**
 * Caso de uso do catálogo de produtos da empresa.
 *
 * @module update-product-method.service
 * @author presencia.com.br
 */
import { auditOf } from '@/domain/audit/audit-entry.js';
import { parseOrThrow } from '@/domain/errors/parse-or-throw.js';
import { updateProductMethodSchema } from '@/domain/products/catalog.schemas.js';
import type { ProductMethod } from '@/domain/products/product-method.js';
import { productMethodNotFound } from '@/domain/products/product.errors.js';
import { UNIT_OF_WORK, type IUnitOfWork } from '@/domain/repositories/unit-of-work.interface.js';
import { Inject, Injectable } from '@nestjs/common';
/** Altera nome ou uso do método com lock e auditoria. */
@Injectable()
export class UpdateProductMethodService {
    constructor(@Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork) {}
    async execute(
        workspaceId: string,
        actorId: string,
        code: string,
        input: unknown,
    ): Promise<ProductMethod> {
        const changes = parseOrThrow(updateProductMethodSchema, input);
        return this.unitOfWork.run(async repos => {
            const before = await repos.productMethods.lock(workspaceId, code);
            if (!before) throw productMethodNotFound();
            const after = { ...before, ...changes };
            await repos.productMethods.save(workspaceId, after);
            await repos.audit.append(
                workspaceId,
                auditOf({
                    actorId,
                    origin: 'user',
                    entity: 'product_method',
                    entityId: after.id,
                    before,
                    after,
                }),
            );
            return after;
        });
    }
}
