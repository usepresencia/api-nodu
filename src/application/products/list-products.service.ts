/**
 * Caso de uso: listar os produtos da empresa.
 *
 * @module list-products.service
 * @author presencia.com.br
 */
import type { Product } from '@/domain/products/product.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { Inject, Injectable } from '@nestjs/common';

/** Lista os produtos da empresa, na ordem do catálogo. */
@Injectable()
export class ListProductsService {
    constructor(@Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork) {}

    execute(workspaceId: string): Promise<Product[]> {
        return this.unitOfWork.run(repos => repos.products.list(workspaceId));
    }
}
