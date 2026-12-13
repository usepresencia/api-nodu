/**
 * Erro de regra de negócio, independente de HTTP.
 *
 * @module domain-error
 * @author presencia.com.br
 */
import type { ErrorCode } from '@/domain/errors/error-codes.js';

/** Erro de regra de negócio com código estável e mensagem para o usuário. */
export class DomainError extends Error {
    constructor(
        readonly code: ErrorCode,
        message: string,
    ) {
        super(message);
        this.name = 'DomainError';
    }
}
