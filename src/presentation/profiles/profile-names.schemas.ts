/**
 * Schemas de entrada da rota de nomes de perfis.
 *
 * @module profile-names.schemas
 * @author presencia.com.br
 */
import { z } from 'zod';

/** Query de `GET /profiles/names`: `ids` com 1 a 200 UUIDs separados por vírgula. */
export const profileNamesQuerySchema = z.object({
    ids: z
        .string()
        .transform(raw =>
            raw
                .split(',')
                .map(id => id.trim())
                .filter(Boolean),
        )
        .pipe(z.array(z.uuid()).min(1).max(200)),
});

/** Query validada de `GET /profiles/names`. */
export type ProfileNamesQuery = z.infer<typeof profileNamesQuerySchema>;
