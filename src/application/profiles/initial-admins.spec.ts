/**
 * Testes da lista de e-mails dos administradores iniciais.
 *
 * @module initial-admins.spec
 * @author presencia.com.br
 */
import { parseInitialAdmins } from '@/application/profiles/initial-admins.js';

describe('parseInitialAdmins', () => {
    it('separa por vírgula, apara e põe em minúsculas', () => {
        expect(parseInitialAdmins(' Lucas@Presencia.com.br, ana@x.com ,,')).toEqual(
            new Set(['lucas@presencia.com.br', 'ana@x.com']),
        );
    });

    it('sem variável não há administrador inicial', () => {
        expect(parseInitialAdmins(undefined).size).toBe(0);
    });
});
