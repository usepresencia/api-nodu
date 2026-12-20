/**
 * Módulo dos produtos e preços da empresa.
 *
 * @module products.module
 * @author presencia.com.br
 */
import { CreateProductMethodService } from '@/application/products/create-product-method.service.js';
import { CreateProductService } from '@/application/products/create-product.service.js';
import { ListProductMethodsService } from '@/application/products/list-product-methods.service.js';
import { ListProductsService } from '@/application/products/list-products.service.js';
import { UpdateProductMethodService } from '@/application/products/update-product-method.service.js';
import { UpdateProductService } from '@/application/products/update-product.service.js';
import { ProductsController } from '@/presentation/products/products.controller.js';
import { Module } from '@nestjs/common';
import { ProductMethodsController } from './product-methods.controller.js';

/** Registra o `ProductsController` e os casos de uso de leitura e gravação dos produtos. */
@Module({
    controllers: [ProductsController, ProductMethodsController],
    providers: [
        ListProductsService,
        UpdateProductService,
        CreateProductService,
        CreateProductMethodService,
        UpdateProductMethodService,
        ListProductMethodsService,
    ],
})
export class ProductsModule {}
