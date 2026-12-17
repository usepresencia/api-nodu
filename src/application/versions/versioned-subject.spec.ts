/**
 * Testes da leitura e da chave dos assuntos versionados.
 *
 * @module versioned-subject.spec
 * @author presencia.com.br
 */
import { parseSubject, subjectKey, writersOf } from '@/application/versions/versioned-subject.js';
import { FakeVersionedResource } from '@test/support/fake-versioned-resource.js';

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

describe('writersOf', () => {
    const resources = { config: new FakeVersionedResource(['owner', 'sales']) };

    it('papéis do recurso do assunto lido do texto', () => {
        expect(writersOf(resources, 'config:brand')).toEqual(['owner', 'sales']);
    });

    it('texto que não é assunto, ou tipo sem recurso, só aceita o proprietário', () => {
        expect(writersOf(resources, 'config:meta_semana')).toEqual(['owner']);
        expect(writersOf(resources, 'qualquer-coisa')).toEqual(['owner']);
        expect(writersOf(resources, 'product:visao')).toEqual(['owner']);
    });
});
