/**
 * Caso de uso: listar os produtos da empresa.
 *
 * @module list-products.service
 * @author presencia.com.br
 */
import type { Product } from '@/domain/products/product.js';
import {
    type IProductRepository,
    PRODUCT_REPOSITORY,
} from '@/domain/repositories/product.repository.interface.js';
import { Inject, Injectable } from '@nestjs/common';

/** Lista os produtos da empresa, na ordem do catálogo. */
@Injectable()
export class ListProductsService {
    constructor(@Inject(PRODUCT_REPOSITORY) private readonly products: IProductRepository) {}

    execute(workspaceId: string): Promise<Product[]> {
        return this.products.list(workspaceId);
    }
}
