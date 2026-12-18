/**
 * Caso de uso do catálogo de produtos da empresa.
 *
 * @module list-product-methods.service
 * @author presencia.com.br
 */
import {
    PRODUCT_METHOD_REPOSITORY,
    type IProductMethodRepository,
} from '@/domain/repositories/product-method.repository.interface.js';
import { Inject, Injectable } from '@nestjs/common';
/** Lista todos os métodos da empresa. */
@Injectable()
export class ListProductMethodsService {
    constructor(
        @Inject(PRODUCT_METHOD_REPOSITORY) private readonly methods: IProductMethodRepository,
    ) {}
    execute(workspaceId: string) {
        return this.methods.list(workspaceId);
    }
}
