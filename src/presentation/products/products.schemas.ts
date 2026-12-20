/**
 * Schemas de entrada das rotas de produtos.
 *
 * @module products.schemas
 * @author presencia.com.br
 */
import { productValueSchema } from '@/domain/products/product-value.js';
import { expectedVersion } from '@/presentation/common/version.schemas.js';
import { z } from 'zod';

/** Corpo de `PATCH /products/:code`: preço em centavos, uso e a versão lida pela tela. */
export const updateProductSchema = productValueSchema.extend({ version: expectedVersion });

/** Corpo validado de `PATCH /products/:code`. */
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
