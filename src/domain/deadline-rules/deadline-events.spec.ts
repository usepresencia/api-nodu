/**
 * Testes do catálogo de domínio.
 *
 * @module deadline-events.spec
 * @author presencia.com.br
 */
import { DEADLINE_EVENTS } from '@/domain/deadline-rules/deadline-events.js';
import { describe, expect, it } from 'vitest';

describe('DEADLINE_EVENTS', () => {
    it('começa com os dois eventos documentados no legado', () => {
        expect(DEADLINE_EVENTS).toEqual([
            {
                code: 'handoff_new',
                label: 'Passagem nova sem atendimento',
                units: ['business_hours', 'business_days'],
            },
            {
                code: 'campaign_stalled',
                label: 'Campanha parada',
                units: ['business_hours', 'business_days'],
            },
        ]);
    });
});
