/**
 * Registro das chaves de configuração do workspace: esquema, valor padrão e quem escreve.
 *
 * @module setting-key
 * @author presencia.com.br
 */
import type { BusinessHours } from '@/domain/calendar/business-calendar.js';
import { type Brand } from '@/domain/settings/brand.js';
import { type ChecklistItem } from '@/domain/settings/publication-checklist.js';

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

/** Devolve a chave registrada ou `null` quando o texto não é uma chave conhecida. */
export const parseSettingKey = (raw: string): SettingKey | null =>
    SETTING_KEYS.find(key => key === raw) ?? null;
