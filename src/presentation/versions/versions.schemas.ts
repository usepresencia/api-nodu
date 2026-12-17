/**
 * Schemas de entrada das rotas de versões.
 *
 * @module versions.schemas
 * @author presencia.com.br
 */
import { z } from 'zod';

/** Parâmetro `:version` da restauração: inteiro a partir de 0 (0 é o padrão). */
export const versionParamSchema = z.coerce.number().int().min(0);

/** Corpo de `POST /config-versions/:subject/:version/restore`: a versão lida pela tela. */
export const restoreVersionSchema = z.object({ version: z.number().int().min(0) }).strict();

/** Corpo validado da restauração. */
export type RestoreVersionInput = z.infer<typeof restoreVersionSchema>;
