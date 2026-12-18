/**
 * Registro de valores padrão, escritores e transições das configurações.
 *
 * @module setting-registry
 * @author presencia.com.br
 */
import type { Role } from '@/domain/access/role.js';
import type { BusinessHours } from '@/domain/calendar/business-calendar.js';
import { parseOrThrow } from '@/domain/errors/parse-or-throw.js';
import type { SettingRow } from '@/domain/repositories/setting.repository.interface.js';
import { defaultBrand } from '@/domain/settings/brand.js';
import {
    assertStableCodes,
    defaultChecklist,
    parseChecklist,
} from '@/domain/settings/publication-checklist.js';
import type { SettingContext, SettingKey, SettingValues } from '@/domain/settings/setting-key.js';
import { brandSchema, checklistSchema, hoursSchema } from '@/domain/settings/setting-schemas.js';
import { z } from 'zod';
/** Expediente padrão das empresas. */
export const DEFAULT_BUSINESS_HOURS: BusinessHours = { start: '08:00', end: '18:00' };
/** Lê o expediente sem depender do nome da empresa. */
export const businessHoursOf = (row: SettingRow | null): BusinessHours =>
    row?.value == null ? { ...DEFAULT_BUSINESS_HOURS } : (row.value as BusinessHours);
/** Esquema, valor padrão e papéis que podem escrever, por chave. */
export const SETTINGS: {
    [K in SettingKey]: {
        schema: z.ZodType<SettingValues[K]>;
        defaultValue(ctx: SettingContext): SettingValues[K];
        writers: readonly Role[];
        parseInput?(raw: unknown): SettingValues[K];
        assertTransition?(previous: SettingValues[K] | null, next: SettingValues[K] | null): void;
    };
} = {
    brand: {
        schema: brandSchema,
        defaultValue: ctx => defaultBrand(ctx.workspaceName),
        writers: ['owner'],
    },
    publication_checklist: {
        schema: checklistSchema,
        parseInput: raw => parseChecklist(parseOrThrow(z.string(), raw)),
        assertTransition: (previous, next) =>
            assertStableCodes(previous ?? defaultChecklist(), next ?? defaultChecklist()),
        defaultValue: defaultChecklist,
        writers: ['owner'],
    },
    business_hours: {
        schema: hoursSchema,
        defaultValue: () => ({ ...DEFAULT_BUSINESS_HOURS }),
        writers: ['owner'],
    },
};
