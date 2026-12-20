/**
 * Schemas de entrada das rotas de acessos e do registro do sistema.
 *
 * @module audit.schemas
 * @author presencia.com.br
 */
import { z } from 'zod';

/** Corpo de `POST /accesses`: IP e navegador como o servidor web os viu. */
export const recordAccessSchema = z.preprocess(
    // Sem corpo o Express deixa `body` indefinido; vale como corpo vazio.
    body => body ?? {},
    z
        .object({ ip: z.string().max(64).optional(), userAgent: z.string().max(512).optional() })
        .strict(),
);

/** Corpo validado de `POST /accesses`. */
export type RecordAccessInput = z.infer<typeof recordAccessSchema>;
