/**
 * Rotas dos produtos e preços da empresa.
 *
 * @module products.controller
 * @author presencia.com.br
 */
import { ListProductsService } from '@/application/products/list-products.service.js';
import { UpdateProductService } from '@/application/products/update-product.service.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import type { Workspace } from '@/domain/workspace/workspace.js';
import { CurrentProfile } from '@/presentation/auth/current-profile.decorator.js';
import { CurrentWorkspace } from '@/presentation/auth/current-workspace.decorator.js';
import { ZodValidationPipe } from '@/presentation/pipes/zod-validation.pipe.js';
import {
    toProductResponse,
    type ProductResponse,
} from '@/presentation/products/products.mapper.js';
import {
    updateProductSchema,
    type UpdateProductInput,
} from '@/presentation/products/products.schemas.js';
import { Body, Controller, Get, Param, Patch } from '@nestjs/common';

/** `/products`: qualquer pessoa da empresa lê; só o proprietário grava. */
@Controller('products')
export class ProductsController {
    constructor(
        private readonly listProducts: ListProductsService,
        private readonly updateProduct: UpdateProductService,
    ) {}

    @Get()
    async list(@CurrentWorkspace() workspace: Workspace): Promise<{ products: ProductResponse[] }> {
        const products = await this.listProducts.execute(workspace.id);
        return { products: products.map(toProductResponse) };
    }

    @Patch(':code')
    async update(
        @CurrentWorkspace() workspace: Workspace,
        @CurrentProfile() actor: Profile,
        @Param('code') code: string,
        @Body(new ZodValidationPipe(updateProductSchema)) body: UpdateProductInput,
    ): Promise<ProductResponse> {
        const { version, ...value } = body;
        return toProductResponse(
            await this.updateProduct.execute(workspace.id, actor, code, value, version),
        );
    }
}
