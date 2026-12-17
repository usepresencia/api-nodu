/**
 * Módulo dos produtos e preços da empresa.
 *
 * @module products.module
 * @author presencia.com.br
 */
import { ListProductsService } from '@/application/products/list-products.service.js';
import { UpdateProductService } from '@/application/products/update-product.service.js';
import { ProductsController } from '@/presentation/products/products.controller.js';
import { Module } from '@nestjs/common';

/** Registra o `ProductsController` e os casos de uso de leitura e gravação dos produtos. */
@Module({
    controllers: [ProductsController],
    providers: [ListProductsService, UpdateProductService],
})
export class ProductsModule {}
