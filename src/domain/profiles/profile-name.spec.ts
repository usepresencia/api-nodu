/**
 * Testes das regras de nome do perfil.
 *
 * @module profile-name.spec
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { displayNameFrom, parseProfileName } from '@/domain/profiles/profile-name.js';

describe('parseProfileName', () => {
    it('RN-006: apara espaços e aceita de 2 a 80 caracteres', () => {
        expect(parseProfileName('  Ana  ')).toBe('Ana');
        expect(parseProfileName('x'.repeat(80))).toHaveLength(80);
    });

    it('RN-006: recusa nome com menos de 2 caracteres', () => {
        expect(() => parseProfileName(' A ')).toThrow(DomainError);
    });

    it('RN-006: recusa nome com mais de 80 caracteres', () => {
        expect(() => parseProfileName('x'.repeat(81))).toThrow(
            'O nome precisa ter de 2 a 80 caracteres.',
        );
    });
});

describe('displayNameFrom', () => {
    it('RF-007: usa o nome do token sem espaços nas pontas', () => {
        expect(displayNameFrom('  Lucas Antônio ', 'x@y.z')).toBe('Lucas Antônio');
    });

    it('RF-007: sem nome usa a parte local do e-mail', () => {
        expect(displayNameFrom(undefined, 'lucas@presencia.com.br')).toBe('lucas');
        expect(displayNameFrom('   ', 'ana@x.com')).toBe('ana');
    });

    it('corta em 80 caracteres', () => {
        expect(displayNameFrom('y'.repeat(100), 'a@b.c')).toHaveLength(80);
    });

    it('RN-006: nunca termina em espaço depois do corte', () => {
        expect(displayNameFrom(`${'y'.repeat(79)} z`, 'a@b.c')).toBe('y'.repeat(79));
    });

    it('RN-006: nome do token com 1 caractere cai para a parte local do e-mail', () => {
        expect(displayNameFrom('A', 'ana@x.com')).toBe('ana');
    });

    it('RN-006: parte local com 1 caractere cai para o e-mail inteiro', () => {
        expect(displayNameFrom(undefined, 'a@x.com')).toBe('a@x.com');
    });

    it.each([
        ['A', 'a@x.com'],
        [`${'y'.repeat(79)} z`, 'b@y.io'],
        [undefined, 'q@w.e'],
    ])('o nome gerado é sempre aceito pelas regras de nome (%j)', (name, email) => {
        const generated = displayNameFrom(name, email);
        expect(parseProfileName(generated)).toBe(generated);
    });
});
