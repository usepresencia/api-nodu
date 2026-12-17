import { DEADLINE_EVENTS } from '@/domain/deadline-rules/deadline-events.js';
import { describe, expect, it } from 'vitest';

describe('DEADLINE_EVENTS', () => {
    it('começa com os dois eventos documentados no legado e suas regras iniciais', () => {
        expect(DEADLINE_EVENTS).toEqual([
            {
                code: 'handoff_new',
                label: 'Passagem nova sem atendimento',
                units: ['business_hours', 'business_days'],
                initialRule: {
                    name: 'Passagem nova sem atendimento',
                    offset: 2,
                    unit: 'business_hours',
                    role: 'strategy',
                },
            },
            {
                code: 'campaign_stalled',
                label: 'Campanha parada',
                units: ['business_hours', 'business_days'],
                initialRule: {
                    name: 'Campanha parada',
                    offset: 1,
                    unit: 'business_hours',
                    role: 'performance',
                },
            },
        ]);
    });

    it('a regra inicial de cada evento usa uma unidade que o evento aceita', () => {
        for (const event of DEADLINE_EVENTS) {
            expect(event.units).toContain(event.initialRule.unit);
        }
    });
});
