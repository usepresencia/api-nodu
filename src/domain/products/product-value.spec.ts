/**
 * Testes do valor versionado de um produto.
 *
 * @module product-value.spec
 * @author presencia.com.br
 */
import { MAX_PRICE_CENTS, parseProductValue } from '@/domain/products/product-value.js';

describe('parseProductValue', () => {
    it('aceita o preço máximo, 99.999.999.999 centavos', () => {
        expect(MAX_PRICE_CENTS).toBe(99_999_999_999);
        expect(parseProductValue({ priceCents: 99_999_999_999, active: true })).toEqual({
            priceCents: 99_999_999_999,
            active: true,
        });
    });

    it('recusa um centavo acima do máximo com VALIDATION_ERROR', () => {
        expect(() => parseProductValue({ priceCents: 100_000_000_000, active: true })).toThrow(
            expect.objectContaining({
                code: 'VALIDATION_ERROR',
                message: 'O preço passa do limite permitido.',
            }),
        );
    });
});
