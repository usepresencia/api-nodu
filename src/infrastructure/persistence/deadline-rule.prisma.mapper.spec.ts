/**
 * Testes da conversão da linha `deadline_rules` na regra de prazo.
 *
 * @module deadline-rule.prisma.mapper.spec
 * @author presencia.com.br
 */
import { toDomain } from '@/infrastructure/persistence/deadline-rule.prisma.mapper.js';
import type { DeadlineRule as DeadlineRuleRow, Prisma } from '@prisma/client';
import { WS } from '@test/support/workspaces.js';

const value = {
    name: 'Lembrete',
    offset: 3,
    unit: 'business_days',
    role: 'sales',
    active: true,
} as const;
const row = (defaultValue: Prisma.JsonValue): DeadlineRuleRow => ({
    ...value,
    id: 'r1',
    workspaceId: WS,
    event: 'campaign_stalled',
    version: 0,
    archivedAt: null,
    createdAt: new Date(0),
    defaultValue,
});

describe('deadline-rule.prisma.mapper', () => {
    it('lê o padrão gravado em JSON', () => {
        expect(toDomain(row(value)).defaultValue).toEqual(value);
    });

    it('recusa padrão gravado fora do formato do valor da regra', () => {
        expect(() => toDomain(row({ ...value, offset: 0 }))).toThrow();
        expect(() => toDomain(row({ name: 'Lembrete' }))).toThrow();
    });
});
