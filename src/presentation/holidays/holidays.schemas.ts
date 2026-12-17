/**
 * Schemas de entrada das rotas de feriados.
 *
 * @module holidays.schemas
 * @author presencia.com.br
 */
import { z } from 'zod';

const nameSchema = z
    .string()
    .trim()
    .min(2, 'O nome deve ter de 2 a 60 caracteres.')
    .max(60, 'O nome deve ter de 2 a 60 caracteres.');

const MIN_YEAR = 2000;
const MAX_YEAR = 2100;

const dateSchema = z.iso
    .date('Informe uma data válida como AAAA-MM-DD.')
    .refine(date => Number(date.slice(0, 4)) >= MIN_YEAR && Number(date.slice(0, 4)) <= MAX_YEAR, {
        message: `Informe uma data entre ${MIN_YEAR} e ${MAX_YEAR}.`,
    });

/** Query de `GET /holidays`: `year` de 2000 a 2100; `archived` vale `false` se ausente. */
export const listHolidaysQuerySchema = z
    .object({
        year: z.coerce.number().int().min(MIN_YEAR).max(MAX_YEAR),
        archived: z
            .enum(['true', 'false'])
            .default('false')
            .transform(value => value === 'true'),
    })
    .strict();

/** Query validada de `GET /holidays`. */
export type ListHolidaysQuery = z.infer<typeof listHolidaysQuerySchema>;

/** Corpo de `POST /holidays`. */
export const createHolidaySchema = z.object({ date: dateSchema, name: nameSchema }).strict();

/** Corpo validado de `POST /holidays`. */
export type CreateHolidayInput = z.infer<typeof createHolidaySchema>;

/** Corpo de `PATCH /holidays/:id`. */
export const renameHolidaySchema = z.object({ name: nameSchema }).strict();

/** Corpo validado de `PATCH /holidays/:id`. */
export type RenameHolidayInput = z.infer<typeof renameHolidaySchema>;

/** Parâmetro `:id` das rotas de feriado. */
export const holidayIdSchema = z.uuid();
