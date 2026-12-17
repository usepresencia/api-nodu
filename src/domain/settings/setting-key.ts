/**
 * Registro das chaves de configuração do workspace: esquema, valor padrão e quem escreve.
 *
 * @module setting-key
 * @author presencia.com.br
 */
import type { Role } from '@/domain/access/role.js';
import type { BusinessHours } from '@/domain/calendar/business-calendar.js';
import { defaultBrand, type Brand } from '@/domain/settings/brand.js';
import { MAX_CODE_LENGTH, type ChecklistItem } from '@/domain/settings/publication-checklist.js';
import { z } from 'zod';

/** Chaves de configuração registradas. */
export const SETTING_KEYS = ['brand', 'publication_checklist', 'business_hours'] as const;

/** Uma chave de configuração registrada. */
export type SettingKey = (typeof SETTING_KEYS)[number];

/** Valor de cada chave. */
export type SettingValues = {
    brand: Brand;
    publication_checklist: ChecklistItem[];
    business_hours: BusinessHours;
};

/** Dados do workspace usados para montar valores padrão. */
export type SettingContext = { workspaceName: string };

const TIME = z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use o formato HH:MM, de 00:00 a 23:59.');

const brandSchema = z.object({
    agency: z.string().trim().min(2).max(60),
    contact: z.string().trim().max(60),
});

const checklistSchema = z
    .array(z.object({ id: z.string().min(1).max(MAX_CODE_LENGTH), name: z.string().min(1) }))
    .min(1)
    .refine(items => new Set(items.map(item => item.id)).size === items.length, {
        message: 'Cada item do checklist precisa de um código próprio.',
    });

const hoursSchema = z.object({ start: TIME, end: TIME }).refine(hours => hours.start < hours.end, {
    message: 'O início do expediente deve ser anterior ao fim.',
    path: ['end'],
});

const DEFAULT_CHECKLIST: readonly ChecklistItem[] = [
    { id: 'dominio', name: 'Domínio apontado e site no ar' },
    { id: 'ssl', name: 'SSL ativo (cadeado)' },
    { id: 'whatsapp', name: 'WhatsApp visível no topo' },
    { id: 'servicos', name: 'Serviços e endereço visíveis' },
    { id: 'formulario', name: 'Formulário testado e chegando' },
    { id: 'pixel', name: 'Pixel e analytics instalados (Performance confere)' },
    { id: 'velocidade', name: 'Abre rápido no celular' },
];

/** Checklist padrão (legado 0022); não depende da empresa. */
export const defaultChecklist = (): ChecklistItem[] => DEFAULT_CHECKLIST.map(item => ({ ...item }));

/** Esquema, valor padrão e papéis que podem escrever, por chave. */
export const SETTINGS: {
    [K in SettingKey]: {
        schema: z.ZodType<SettingValues[K]>;
        defaultValue(ctx: SettingContext): SettingValues[K];
        writers: readonly Role[];
    };
} = {
    brand: {
        schema: brandSchema,
        defaultValue: ctx => defaultBrand(ctx.workspaceName),
        writers: ['owner'],
    },
    publication_checklist: {
        schema: checklistSchema,
        defaultValue: defaultChecklist,
        writers: ['owner'],
    },
    business_hours: {
        schema: hoursSchema,
        defaultValue: () => ({ start: '08:00', end: '18:00' }),
        writers: ['owner'],
    },
};

/** Devolve a chave registrada ou `null` quando o texto não é uma chave conhecida. */
export const parseSettingKey = (raw: string): SettingKey | null =>
    SETTING_KEYS.find(key => key === raw) ?? null;
