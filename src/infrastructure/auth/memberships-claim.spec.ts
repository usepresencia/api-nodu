/**
 * Testes da leitura dos vínculos com a NODU nas claims do token.
 *
 * @module memberships-claim.spec
 * @author presencia.com.br
 */
import { membershipsFrom } from '@/infrastructure/auth/memberships-claim.js';

describe('membershipsFrom', () => {
    it('lê noduMemberships com companyId e role', () => {
        expect(
            membershipsFrom({
                noduMemberships: [
                    { companyId: 'agencia', role: 'sales', name: 'Agência' },
                    { companyId: 'outra', role: 'owner', name: 'Outra' },
                ],
            }),
        ).toEqual([
            { companyId: 'agencia', role: 'sales', name: 'Agência' },
            { companyId: 'outra', role: 'owner', name: 'Outra' },
        ]);
    });

    it.each([
        ['ausente', {}],
        ['não é lista', { noduMemberships: 'agencia' }],
        ['nulo', { noduMemberships: null }],
    ])('claim %s vira lista vazia', (_name, claims) => {
        expect(membershipsFrom(claims)).toEqual([]);
    });

    it('descarta itens mal formados e mantém os válidos', () => {
        expect(
            membershipsFrom({
                noduMemberships: [
                    null,
                    { companyId: 'agencia' },
                    { companyId: 1, role: 'sales' },
                    { companyId: 'agencia', role: 'strategy', name: 'Agência', extra: true },
                    { companyId: 'agencia', role: 'sales' },
                ],
            }),
        ).toEqual([{ companyId: 'agencia', role: 'strategy', name: 'Agência' }]);
    });
});
