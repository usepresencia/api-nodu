/**
 * Testes do valor versionado da regra de prazo.
 *
 * @module deadline-rule-value.spec
 * @author presencia.com.br
 */
import { validateDeadlineRuleValue } from '@/domain/deadline-rules/deadline-rule-value.js';

const value = {
    name: 'Lembrete',
    offset: 3,
    unit: 'business_days',
    role: 'sales',
    active: true,
};

describe('validateDeadlineRuleValue', () => {
    it('aceita o valor completo para um evento do catálogo', () => {
        expect(validateDeadlineRuleValue('handoff_new', value)).toEqual(value);
    });

    it.each([
        ['nome curto', { ...value, name: 'A' }],
        ['nome longo', { ...value, name: 'x'.repeat(81) }],
        ['deslocamento zero', { ...value, offset: 0 }],
        ['deslocamento acima de 999', { ...value, offset: 1000 }],
        ['deslocamento decimal', { ...value, offset: 1.5 }],
        ['unidade desconhecida', { ...value, unit: 'weeks' }],
        ['papel desconhecido', { ...value, role: 'admin' }],
        ['sem uso', { ...value, active: undefined }],
        ['campo a mais', { ...value, event: 'campaign_stalled' }],
    ])('%s é recusado com VALIDATION_ERROR', (_name, invalid) => {
        expect(() => validateDeadlineRuleValue('handoff_new', invalid)).toThrow(
            expect.objectContaining({ code: 'VALIDATION_ERROR' }),
        );
    });

    it('evento fora do catálogo é recusado com SETTING_INVALID', () => {
        expect(() => validateDeadlineRuleValue('x', value)).toThrow(
            expect.objectContaining({
                code: 'SETTING_INVALID',
                message: 'Evento fora do catálogo.',
            }),
        );
    });

    it('unidade que o evento não aceita é recusada com SETTING_INVALID', () => {
        expect(() =>
            validateDeadlineRuleValue('campaign_stalled', { ...value, unit: 'calendar_days' }),
        ).toThrow(
            expect.objectContaining({
                code: 'SETTING_INVALID',
                message: 'Este evento não aceita a unidade escolhida.',
            }),
        );
    });
});
