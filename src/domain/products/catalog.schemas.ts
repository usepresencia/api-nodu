/**
 * Contrato do catálogo de produtos da empresa.
 *
 * @module catalog.schemas
 * @author presencia.com.br
 */
import { z } from 'zod';
/** Código estável de cadastro. */
const catalogCode = z
    .string()
    .regex(/^[a-z][a-z0-9_]*$/)
    .max(40);
/** Nome de cadastro. */
const catalogName = z.string().trim().min(2).max(80);
/** Metadados de criação do produto. */
export const createProductSchema = z
    .object({
        code: catalogCode,
        name: catalogName,
        method: catalogCode,
        kind: z.enum(['one_time', 'monthly']),
        sortOrder: z.number().int().min(0).max(2147483647),
    })
    .strict();
/** Entrada de método novo. */
export const createProductMethodSchema = z
    .object({ code: catalogCode, name: catalogName })
    .strict();
/** Alteração de método, sem mudar o código. */
export const updateProductMethodSchema = z
    .object({ name: catalogName.optional(), active: z.boolean().optional() })
    .strict()
    .refine(input => Object.keys(input).length > 0, 'Informe nome ou situação.');
