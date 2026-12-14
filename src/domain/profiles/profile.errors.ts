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
        'Já existe um perfil com este e-mail. Fale com o administrador.',
    );
