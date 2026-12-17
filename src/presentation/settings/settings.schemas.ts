/**
 * Schemas de entrada das rotas de configurações.
 *
 * @module settings.schemas
 * @author presencia.com.br
 */
import { z } from 'zod';

const version = z.number().int().min(0);

/** Corpo de `PUT /config/:key`: o valor completo da chave e a versão lida pela tela. */
export const updateSettingSchema = z.object({ value: z.unknown(), version }).strict();

/** Corpo validado de `PUT /config/:key`. */
export type UpdateSettingInput = z.infer<typeof updateSettingSchema>;

/** Corpo de `PUT /config/publication_checklist`: o texto "código | nome", um item por linha. */
export const updateChecklistSchema = z.object({ text: z.string(), version }).strict();

/** Corpo validado de `PUT /config/publication_checklist`. */
export type UpdateChecklistInput = z.infer<typeof updateChecklistSchema>;
