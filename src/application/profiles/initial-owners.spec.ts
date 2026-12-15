/**
 * Testes da lista de e-mails dos proprietários iniciais.
 *
 * @module initial-owners.spec
 * @author presencia.com.br
 */
import { parseInitialOwners } from '@/application/profiles/initial-owners.js';

describe('parseInitialOwners', () => {
    it('separa por vírgula, apara e põe em minúsculas', () => {
        expect(parseInitialOwners(' Lucas@Presencia.com.br, ana@x.com ,,')).toEqual(
            new Set(['lucas@presencia.com.br', 'ana@x.com']),
        );
    });

    it('sem variável não há proprietário inicial', () => {
        expect(parseInitialOwners(undefined).size).toBe(0);
    });
});
