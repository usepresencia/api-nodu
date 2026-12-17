/**
 * Testes da leitura e da chave dos assuntos versionados.
 *
 * @module versioned-subject.spec
 * @author presencia.com.br
 */
import { parseSubject, subjectKey } from '@/application/versions/versioned-subject.js';

const RULE_ID = '0f8c2b6e-1d3a-4c5b-9e7f-2a1b3c4d5e6f';

describe('parseSubject', () => {
    it('lê uma chave de configuração registrada', () => {
        expect(parseSubject('config:brand')).toEqual({ kind: 'config', key: 'brand' });
    });

    it('lê um produto', () => {
        expect(parseSubject('product:visao')).toEqual({ kind: 'product', code: 'visao' });
    });

    it('lê uma regra de prazo por UUID v4, em minúsculas', () => {
        expect(parseSubject(`deadline_rule:${RULE_ID.toUpperCase()}`)).toEqual({
            kind: 'deadline_rule',
            id: RULE_ID,
        });
    });

    it.each([
        'config:meta_semana',
        'deadline_rule:123',
        'x:y',
        'brand',
        'product:',
        'product:Visao',
        'deadline_rule:0f8c2b6e-1d3a-1c5b-9e7f-2a1b3c4d5e6f',
    ])('%s não é um assunto', raw => {
        expect(parseSubject(raw)).toBeNull();
    });
});

describe('subjectKey', () => {
    it.each(['config:brand', 'product:visao', `deadline_rule:${RULE_ID}`])(
        '%s volta ao mesmo texto',
        raw => {
            expect(subjectKey(parseSubject(raw)!)).toBe(raw);
        },
    );
});
