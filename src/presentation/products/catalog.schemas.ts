/**
 * Esquemas HTTP dos cadastros de métodos e produtos.
 *
 * @module catalog.schemas
 * @author presencia.com.br
 */
import {
    createProductMethodSchema,
    createProductSchema,
    updateProductMethodSchema,
} from '@/domain/products/catalog.schemas.js';
import { z } from 'zod';
export {
    createProductMethodSchema,
    createProductSchema,
    updateProductMethodSchema,
} from '@/domain/products/catalog.schemas.js';
/** Metadados de produto novo. */
export type CreateProductInput = z.infer<typeof createProductSchema>;
/** Método novo. */
export type CreateProductMethodInput = z.infer<typeof createProductMethodSchema>;
/** Alterações permitidas do método. */
export type UpdateProductMethodInput = z.infer<typeof updateProductMethodSchema>;
