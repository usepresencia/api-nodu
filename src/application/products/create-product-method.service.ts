/**
 * Caso de uso do catálogo de produtos da empresa.
 *
 * @module create-product-method.service
 * @author presencia.com.br
 */
import { auditOf } from '@/domain/audit/audit-entry.js';
import { parseOrThrow } from '@/domain/errors/parse-or-throw.js';
import { createProductMethodSchema } from '@/domain/products/catalog.schemas.js';
import type { ProductMethod } from '@/domain/products/product-method.js';
import { UNIT_OF_WORK, type IUnitOfWork } from '@/domain/repositories/unit-of-work.interface.js';
import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
/** Cria método ativo com auditoria na mesma transação. */
@Injectable()
export class CreateProductMethodService {
    constructor(@Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork) {}
    async execute(workspaceId: string, actorId: string, input: unknown): Promise<ProductMethod> {
        const metadata = parseOrThrow(createProductMethodSchema, input);
        return this.unitOfWork.run(async repos => {
            const method = { id: randomUUID(), ...metadata, active: true };
            await repos.productMethods.insert(workspaceId, method);
            await repos.audit.append(
                workspaceId,
                auditOf({
                    actorId,
                    origin: 'user',
                    entity: 'product_method',
                    entityId: method.id,
                    before: null,
                    after: method,
                }),
            );
            return method;
        });
    }
}
