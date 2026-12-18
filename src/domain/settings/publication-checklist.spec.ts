/**
 * Testes do checklist de publicação.
 *
 * @module publication-checklist.spec
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { assertStableCodes, parseChecklist } from '@/domain/settings/publication-checklist.js';

describe('parseChecklist', () => {
    it('lê "código | nome" e só o nome', () => {
        expect(parseChecklist('ssl | SSL ativo\nDomínio no ar')).toEqual([
            { id: 'ssl', name: 'SSL ativo' },
            { id: 'dominio_no_ar', name: 'Domínio no ar' },
        ]);
    });

    it('ignora linhas em branco e apara espaços', () => {
        expect(parseChecklist('  \n SSL ativo \n')).toEqual([
            { id: 'ssl_ativo', name: 'SSL ativo' },
        ]);
    });

    it('corta o código em 40 caracteres', () => {
        expect(parseChecklist(`${'a'.repeat(50)} | Nome`)[0].id).toBe('a'.repeat(40));
    });

    it('recusa linha sem nome', () => {
        expect(() => parseChecklist('ssl |')).toThrow('Linha inválida: "ssl |".');
    });

    it('recusa item repetido', () => {
        expect(() => parseChecklist('Domínio\ndominio')).toThrow('Item repetido: "dominio".');
    });

    it('lança VALUE_INVALID', () => {
        try {
            parseChecklist('ssl |');
            expect.unreachable();
        } catch (error) {
            expect(error).toBeInstanceOf(DomainError);
            expect((error as DomainError).code).toBe(ErrorCode.VALUE_INVALID);
        }
    });
});

describe('texto do checklist', () => {
    it('escreve uma linha "código | nome" por item e volta pelo parser', () => {
        const items = [
            { id: 'ssl', name: 'SSL ativo' },
            { id: 'dominio', name: 'Domínio' },
        ];
        expect(parseChecklist('ssl | SSL ativo\ndominio | Domínio')).toEqual(items);
    });
});

describe('assertStableCodes', () => {
    it('recusa mudar o código de um item existente', () => {
        expect(() =>
            assertStableCodes(
                [{ id: 'ssl', name: 'SSL ativo' }],
                [{ id: 'cadeado', name: 'SSL ativo' }],
            ),
        ).toThrow('O código de "SSL ativo" não pode mudar.');
    });

    it('aceita um item novo com o mesmo nome de um existente que manteve o código', () => {
        expect(() =>
            assertStableCodes(
                [{ id: 'ssl', name: 'SSL ativo' }],
                [
                    { id: 'ssl', name: 'SSL ativo' },
                    { id: 'cadeado', name: 'SSL ativo' },
                ],
            ),
        ).not.toThrow();
    });

    it('aceita apagar um de dois itens de mesmo nome e códigos diferentes', () => {
        expect(() =>
            assertStableCodes(
                [
                    { id: 'a', name: 'X' },
                    { id: 'b', name: 'X' },
                ],
                [{ id: 'a', name: 'X' }],
            ),
        ).not.toThrow();
    });

    it('aceita remover e acrescentar itens', () => {
        const previous = [
            { id: 'ssl', name: 'SSL ativo' },
            { id: 'dominio', name: 'Domínio' },
        ];
        expect(() => {
            assertStableCodes(previous, [{ id: 'ssl', name: 'SSL ativo' }]);
            assertStableCodes(previous, [...previous, { id: 'pixel', name: 'Pixel' }]);
        }).not.toThrow();
    });
});

it('aceita checklist vazio e texto em branco', () => {
    expect(parseChecklist('')).toEqual([]);
    expect(parseChecklist('  \n ')).toEqual([]);
});
