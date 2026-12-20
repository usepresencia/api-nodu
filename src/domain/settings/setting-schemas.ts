/**
 * Esquemas dos valores das configurações.
 *
 * @module setting-schemas
 * @author presencia.com.br
 */
import { TIME_OF_DAY } from '@/domain/calendar/business-calendar.js';
import { MAX_CODE_LENGTH } from '@/domain/settings/publication-checklist.js';
import { z } from 'zod';
const TIME = z.string().regex(TIME_OF_DAY, 'Use o formato HH:MM, de 00:00 a 23:59.');

export const brandSchema = z.object({
    agency: z.string().trim().min(2).max(60),
    contact: z.string().trim().max(60),
});

export const checklistSchema = z
    .array(z.object({ id: z.string().min(1).max(MAX_CODE_LENGTH), name: z.string().min(1) }))
    .refine(items => new Set(items.map(item => item.id)).size === items.length, {
        message: 'Cada item do checklist precisa de um código próprio.',
    });

export const hoursSchema = z
    .object({ start: TIME, end: TIME })
    .refine(hours => hours.start < hours.end, {
        message: 'O início do expediente deve ser anterior ao fim.',
        path: ['end'],
    });
