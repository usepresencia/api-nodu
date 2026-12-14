/**
 * Testes do papel que a pessoa recebe no produto NODU do login central.
 *
 * @module product-role.policy.spec
 * @author presencia.com.br
 */
import { productRole } from '@/domain/access/product-role.policy.js';

describe('productRole', () => {
    it('sem papéis a pessoa não é membro do produto', () => {
        expect(productRole([], false)).toBeNull();
    });

    it('perfil bloqueado não é membro do produto', () => {
        expect(productRole(['admin'], true)).toBeNull();
    });

    it.each([
        [['performance', 'admin'], 'admin'],
        [['sales', 'strategy'], 'strategy'],
        [['performance', 'sales'], 'sales'],
        [['performance'], 'performance'],
    ] as const)('usa o papel principal entre %j', (roles, expected) => {
        expect(productRole([...roles], false)).toBe(expected);
    });
});
