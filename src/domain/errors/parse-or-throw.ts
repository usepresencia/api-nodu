/**
 * Tradução de falhas de esquema para erros de domínio.
 *
 * @module parse-or-throw
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { z } from 'zod';
/** Valida sem interceptar falhas técnicas do esquema. */
export function parseOrThrow<T>(
    schema: z.ZodType<T>,
    value: unknown,
    toError: (message: string) => DomainError = message =>
        new DomainError(ErrorCode.VALIDATION_ERROR, message),
): T {
    const result = schema.safeParse(value);
    if (!result.success) throw toError(result.error.issues[0]?.message ?? 'Valor inválido.');
    return result.data;
}
