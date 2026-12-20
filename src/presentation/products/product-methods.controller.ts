/**
 * Rotas HTTP do cadastro de métodos da empresa.
 *
 * @module product-methods.controller
 * @author presencia.com.br
 */
import { CreateProductMethodService } from '@/application/products/create-product-method.service.js';
import { ListProductMethodsService } from '@/application/products/list-product-methods.service.js';
import { UpdateProductMethodService } from '@/application/products/update-product-method.service.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import type { Workspace } from '@/domain/workspace/workspace.js';
import { CurrentProfile } from '@/presentation/auth/current-profile.decorator.js';
import { CurrentWorkspace } from '@/presentation/auth/current-workspace.decorator.js';
import { RequireRoles } from '@/presentation/auth/require-roles.decorator.js';
import { ZodValidationPipe } from '@/presentation/pipes/zod-validation.pipe.js';
import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import {
    createProductMethodSchema,
    updateProductMethodSchema,
    type CreateProductMethodInput,
    type UpdateProductMethodInput,
} from './catalog.schemas.js';
/** Rotas do cadastro de métodos. */
@Controller('product-methods')
export class ProductMethodsController {
    constructor(
        private readonly list: ListProductMethodsService,
        private readonly create: CreateProductMethodService,
        private readonly update: UpdateProductMethodService,
    ) {}
    @Get() async all(@CurrentWorkspace() workspace: Workspace) {
        return { methods: await this.list.execute(workspace.id) };
    }
    @Post() @RequireRoles('owner') add(
        @CurrentWorkspace() workspace: Workspace,
        @CurrentProfile() actor: Profile,
        @Body(new ZodValidationPipe(createProductMethodSchema)) body: CreateProductMethodInput,
    ) {
        return this.create.execute(workspace.id, actor.id, body);
    }
    @Patch(':code') @RequireRoles('owner') change(
        @CurrentWorkspace() workspace: Workspace,
        @CurrentProfile() actor: Profile,
        @Param('code') code: string,
        @Body(new ZodValidationPipe(updateProductMethodSchema)) body: UpdateProductMethodInput,
    ) {
        return this.update.execute(workspace.id, actor.id, code, body);
    }
}
