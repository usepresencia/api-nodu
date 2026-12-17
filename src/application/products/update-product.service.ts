/**
 * Caso de uso: gravar o preço e o uso de um produto da empresa.
 *
 * @module update-product.service
 * @author presencia.com.br
 */
import { PRODUCT_RESOURCE } from '@/application/products/product-resource.js';
import { commitVersionedChange } from '@/application/versions/commit-versioned-change.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import { parseProductValue, type ProductValue } from '@/domain/products/product-value.js';
import type { Product } from '@/domain/products/product.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { subjectNotFound, subjectWriteForbidden } from '@/domain/versions/version.errors.js';
import { Inject, Injectable } from '@nestjs/common';

/** Grava preço e uso de um produto com versão nova e auditoria. */
@Injectable()
export class UpdateProductService {
    constructor(
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    /**
     * Grava o valor e devolve o produto já na versão nova.
     *
     * @throws DomainError `FORBIDDEN` se o papel não grava produtos; `VALIDATION_ERROR` se o valor
     *   não vale; `NOT_FOUND` se a empresa não tem o produto; `CONFLICT` se `expectedVersion` não é a atual
     */
    async execute(
        workspaceId: string,
        actor: Profile,
        code: string,
        value: ProductValue,
        expectedVersion: number,
    ): Promise<Product> {
        const subject = { kind: 'product', code } as const;
        if (!PRODUCT_RESOURCE.writers(subject).some(role => actor.roles.includes(role))) {
            throw subjectWriteForbidden();
        }
        await commitVersionedChange(
            { unitOfWork: this.unitOfWork, clock: this.clock },
            {
                workspaceId,
                actorId: actor.id,
                subject,
                expectedVersion,
                value: parseProductValue(value),
                restoredFrom: null,
                resource: PRODUCT_RESOURCE,
            },
        );
        const product = await this.unitOfWork.run(repos =>
            repos.products.findByCode(workspaceId, code),
        );
        if (!product) throw subjectNotFound();
        return product;
    }
}
