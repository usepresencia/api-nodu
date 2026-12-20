/**
 * Contrato do catálogo de produtos da empresa.
 *
 * @module product.errors
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
/** Código já usado na empresa. */
export const catalogCodeInUse = () => new DomainError(ErrorCode.CONFLICT, 'Código já cadastrado.');
/** Método ausente na empresa. */
export const productMethodNotFound = () =>
    new DomainError(ErrorCode.NOT_FOUND, 'Método não encontrado.');
/** Método indisponível para produto novo. */
export const invalidProductMethod = () =>
    new DomainError(ErrorCode.VALUE_INVALID, 'Escolha um método ativo da empresa.');
