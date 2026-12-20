/**
 * Contratos compartilhados de entrada exercitados pelos schemas consumidores.
 *
 * @module input-contracts.spec
 * @author presencia.com.br
 */
import {
    listDeadlineRulesQuerySchema,
    updateDeadlineRuleSchema,
} from '@/presentation/deadline-rules/deadline-rules.schemas.js';
import { listHolidaysQuerySchema } from '@/presentation/holidays/holidays.schemas.js';
import { updateProductSchema } from '@/presentation/products/products.schemas.js';
import {
    updateChecklistSchema,
    updateSettingSchema,
} from '@/presentation/settings/settings.schemas.js';
import { listUsersQuerySchema } from '@/presentation/users/users.schemas.js';
import { restoreVersionSchema } from '@/presentation/versions/versions.schemas.js';

describe('contratos de consulta e escrita', () => {
    it.each([
        [listDeadlineRulesQuerySchema, {}],
        [listHolidaysQuerySchema, { year: '2026' }],
        [listUsersQuerySchema, {}],
    ])('preserva default, conversão e rejeição de flags no consumidor %#', (schema, query) => {
        expect(schema.parse(query).archived).toBe(false);
        expect(schema.parse({ ...query, archived: 'false' }).archived).toBe(false);
        expect(schema.parse({ ...query, archived: 'true' }).archived).toBe(true);
        for (const archived of [true, false, 0, 1, '', 'TRUE', '1', null, ['true']]) {
            expect(schema.safeParse({ ...query, archived }).success).toBe(false);
        }
        expect(schema.safeParse({ ...query, extra: true }).success).toBe(false);
    });

    it.each([
        [
            updateDeadlineRuleSchema,
            { name: 'Prazo', offset: 1, unit: 'calendar_days', role: 'owner', active: true },
        ],
        [updateProductSchema, { priceCents: null, active: true }],
        [updateSettingSchema, { value: 'valor' }],
        [updateChecklistSchema, { text: '' }],
        [restoreVersionSchema, {}],
    ])('preserva versão numérica obrigatória e objeto estrito no consumidor %#', (schema, body) => {
        for (const version of [0, 12])
            expect(schema.parse({ ...body, version })).toMatchObject({ version });
        for (const version of [undefined, null, '0', true, -1, 0.5, Infinity, NaN]) {
            expect(schema.safeParse({ ...body, version }).success).toBe(false);
        }
        expect(schema.safeParse({ ...body, version: 0, extra: true }).success).toBe(false);
    });
});
