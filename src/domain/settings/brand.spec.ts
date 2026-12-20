/**
 * Testes da marca do workspace.
 *
 * @module brand.spec
 * @author presencia.com.br
 */
import { defaultBrand } from '@/domain/settings/brand.js';

describe('defaultBrand', () => {
    it('usa o nome do workspace como agência e deixa o contato vazio', () => {
        expect(defaultBrand('Clínica Aurora')).toEqual({ agency: 'Clínica Aurora', contact: '' });
    });
});
