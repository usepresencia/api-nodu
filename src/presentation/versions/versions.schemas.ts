/**
 * Schemas de entrada das rotas de versões.
 *
 * @module versions.schemas
 * @author presencia.com.br
 */
import { expectedVersion } from '@/presentation/common/version.schemas.js';
import { z } from 'zod';

/** Parâmetro `:version` da restauração: só algarismos, inteiro seguro a partir de 0 (0 é o padrão). */
export const versionParamSchema = z
    .string()
    .regex(/^\d+$/, 'Informe a versão só com algarismos.')
    .transform(Number)
    .pipe(z.number().int().min(0).max(Number.MAX_SAFE_INTEGER));

/** Corpo de `POST /config-versions/:subject/:version/restore`: a versão lida pela tela. */
export const restoreVersionSchema = z.object({ version: expectedVersion }).strict();

/** Corpo validado da restauração. */
export type RestoreVersionInput = z.infer<typeof restoreVersionSchema>;
