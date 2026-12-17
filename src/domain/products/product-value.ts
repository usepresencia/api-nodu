/**
 * Valor versionado de um produto: preço em centavos inteiros e se está em uso.
 *
 * @module product-value
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { z } from 'zod';

/** Maior preço aceito, em centavos. */
export const MAX_PRICE_CENTS = 99_999_999_999;

/** Esquema do valor: `priceCents` inteiro de 0 ao máximo, ou nulo quando ainda não informado. */
export const productValueSchema = z
    .object({
        priceCents: z
            .number('Informe o preço em centavos, como número inteiro.')
            .int('Informe o preço em centavos, como número inteiro.')
            .min(0, 'O preço não pode ser negativo.')
            .max(MAX_PRICE_CENTS, 'O preço passa do limite permitido.')
            .nullable(),
        active: z.boolean('Informe se o produto está em uso.'),
    })
    .strict();

/** Valor versionado de um produto. */
export type ProductValue = z.infer<typeof productValueSchema>;

/** Padrão de todo produto (versão 0): sem preço e em uso. */
export const DEFAULT_PRODUCT_VALUE: ProductValue = { priceCents: null, active: true };

/**
 * Valida o valor pelo esquema.
 *
 * @throws DomainError `VALIDATION_ERROR` com a primeira mensagem do esquema
 */
export function parseProductValue(value: unknown): ProductValue {
    const result = productValueSchema.safeParse(value);
    if (!result.success) {
        throw new DomainError(
            ErrorCode.VALIDATION_ERROR,
            result.error.issues[0]?.message ?? 'Valor inválido.',
        );
    }
    return result.data;
}
