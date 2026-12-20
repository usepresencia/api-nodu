/**
 * Erros de domínio dos perfis.
 *
 * @module profile.errors
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';

/** Outro perfil já usa o e-mail informado. */
export const emailInUse = () =>
    new DomainError(
        ErrorCode.CONFLICT,
        'Já existe um perfil com este e-mail. Fale com o responsável pelo acesso.',
    );

/** Não existe perfil com o id informado. */
export const profileNotFound = () => new DomainError(ErrorCode.NOT_FOUND, 'Pessoa não encontrada.');

/** Recusa lote excessivo de perfis. */
export const tooManyProfileIds = () =>
    new DomainError(ErrorCode.VALIDATION_ERROR, 'Peça no máximo 200 perfis por vez.');
