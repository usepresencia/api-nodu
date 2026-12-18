/**
 * Rotas dos produtos e preços da empresa.
 *
 * @module products.controller
 * @author presencia.com.br
 */
import { CreateProductService } from '@/application/products/create-product.service.js';
import { ListProductsService } from '@/application/products/list-products.service.js';
import { UpdateProductService } from '@/application/products/update-product.service.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import type { Workspace } from '@/domain/workspace/workspace.js';
import { CurrentProfile } from '@/presentation/auth/current-profile.decorator.js';
import { CurrentWorkspace } from '@/presentation/auth/current-workspace.decorator.js';
import { RequireRoles } from '@/presentation/auth/require-roles.decorator.js';
import { ZodValidationPipe } from '@/presentation/pipes/zod-validation.pipe.js';
import {
    toProductResponse,
    type ProductResponse,
} from '@/presentation/products/products.mapper.js';
import {
    updateProductSchema,
    type UpdateProductInput,
} from '@/presentation/products/products.schemas.js';
import { VersionedSubject } from '@/presentation/versions/versioned-access.decorator.js';
import { VersionedAccessGuard } from '@/presentation/versions/versioned-access.guard.js';
import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { createProductSchema, type CreateProductInput } from './catalog.schemas.js';

/** `/products`: qualquer pessoa da empresa lê; só o proprietário grava. */
@Controller('products')
export class ProductsController {
    constructor(
        private readonly createProduct: CreateProductService,
        private readonly listProducts: ListProductsService,
        private readonly updateProduct: UpdateProductService,
    ) {}

    @Post()
    @RequireRoles('owner')
    async create(
        @CurrentWorkspace() workspace: Workspace,
        @CurrentProfile() actor: Profile,
        @Body(new ZodValidationPipe(createProductSchema)) body: CreateProductInput,
    ): Promise<ProductResponse> {
        return toProductResponse(await this.createProduct.execute(workspace.id, actor.id, body));
    }

    @Get()
    async list(@CurrentWorkspace() workspace: Workspace): Promise<{ products: ProductResponse[] }> {
        const products = await this.listProducts.execute(workspace.id);
        return { products: products.map(toProductResponse) };
    }

    @Patch(':code')
    @VersionedSubject({ kind: 'product', parameter: 'code' })
    @UseGuards(VersionedAccessGuard)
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
