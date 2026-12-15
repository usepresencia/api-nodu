/**
 * Testes da leitura da restrição única violada (P2002).
 *
 * @module unique-violation.spec
 * @author presencia.com.br
 */
import { violatedUniqueFields } from '@/infrastructure/persistence/unique-violation.js';

describe('violatedUniqueFields', () => {
    it('lê o índice no formato do adaptador pg do Prisma 7', () => {
        expect(
            violatedUniqueFields({
                driverAdapterError: {
                    cause: { constraint: { index: 'profiles_firebase_uid_key' } },
                },
            }),
        ).toEqual(['profiles_firebase_uid_key']);
    });

    it('lê `target` (lista de campos ou nome do índice) quando existe', () => {
        expect(violatedUniqueFields({ target: ['firebase_uid'] })).toEqual(['firebase_uid']);
        expect(violatedUniqueFields({ target: 'profiles_email_key' })).toEqual([
            'profiles_email_key',
        ]);
    });

    it('sem informação devolve lista vazia', () => {
        expect(violatedUniqueFields(undefined)).toEqual([]);
        expect(violatedUniqueFields({ outra: 1 })).toEqual([]);
    });

    it('formatos malformados devolvem lista vazia, sem lançar', () => {
        for (const meta of [
            null,
            'texto',
            { driverAdapterError: 'x' },
            { driverAdapterError: { cause: null } },
            { driverAdapterError: { cause: { constraint: { index: 5 } } } },
            { target: [1, 2] },
        ]) {
            expect(violatedUniqueFields(meta)).toEqual([]);
        }
    });
});
