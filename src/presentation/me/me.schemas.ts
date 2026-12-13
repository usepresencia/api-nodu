/**
 * Schemas de entrada das rotas do próprio perfil.
 *
 * @module me.schemas
 * @author presencia.com.br
 */
import { z } from 'zod';

/** Corpo de `PATCH /me`: só o nome; outros campos são descartados. */
export const renameMeSchema = z.object({ name: z.string() }).strip();

/** Corpo validado de `PATCH /me`. */
export type RenameMeInput = z.infer<typeof renameMeSchema>;
