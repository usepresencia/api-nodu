/**
 * Testes da leitura dos vínculos com a NODU nas claims do token.
 *
 * @module memberships-claim.spec
 * @author presencia.com.br
 */
import { membershipsFrom } from '@/infrastructure/auth/memberships-claim.js';

const AGENCIA = '5b0c1f4e-6a53-4f0b-9d0e-3c2a7e8d1a01';
const OUTRA = '9c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e5f';

describe('membershipsFrom', () => {
    it('lê noduMemberships com companyId e role', () => {
        expect(
            membershipsFrom({
                noduMemberships: [
                    { companyId: AGENCIA, role: 'sales', name: 'Agência' },
                    { companyId: OUTRA, role: 'owner', name: 'Outra' },
                ],
            }),
        ).toEqual([
            { companyId: AGENCIA, role: 'sales', name: 'Agência' },
            { companyId: OUTRA, role: 'owner', name: 'Outra' },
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
                    { companyId: AGENCIA },
                    { companyId: 1, role: 'sales' },
                    { companyId: AGENCIA, role: 'strategy', name: 'Agência', extra: true },
                    { companyId: AGENCIA, role: 'sales' },
                ],
            }),
        ).toEqual([{ companyId: AGENCIA, role: 'strategy', name: 'Agência' }]);
    });

    it('descarta vínculo com companyId fora do UUID v4', () => {
        expect(
            membershipsFrom({
                noduMemberships: [
                    { companyId: 'agencia', role: 'sales', name: 'Antiga' },
                    {
                        companyId: '5b0c1f4e-6a53-1f0b-9d0e-3c2a7e8d1a01',
                        role: 'sales',
                        name: 'V1',
                    },
                    { companyId: OUTRA, role: 'owner', name: 'Outra' },
                ],
            }),
        ).toEqual([{ companyId: OUTRA, role: 'owner', name: 'Outra' }]);
    });

    it('devolve o companyId em minúsculas', () => {
        expect(
            membershipsFrom({
                noduMemberships: [{ companyId: AGENCIA.toUpperCase(), role: 'sales', name: 'A' }],
            }),
        ).toEqual([{ companyId: AGENCIA, role: 'sales', name: 'A' }]);
    });

    it('mantém só o primeiro vínculo de cada empresa', () => {
        expect(
            membershipsFrom({
                noduMemberships: [
                    { companyId: AGENCIA, role: 'sales', name: 'Agência' },
                    { companyId: OUTRA, role: 'owner', name: 'Outra' },
                    { companyId: AGENCIA.toUpperCase(), role: 'owner', name: 'Repetida' },
                ],
            }),
        ).toEqual([
            { companyId: AGENCIA, role: 'sales', name: 'Agência' },
            { companyId: OUTRA, role: 'owner', name: 'Outra' },
        ]);
    });
});
