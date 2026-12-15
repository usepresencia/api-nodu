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

/** Outro perfil já está ligado a esta conta do login central. */
export const firebaseUidInUse = () =>
    new DomainError(
        ErrorCode.CONFLICT,
        'Esta conta do login central já está ligada a outra pessoa. Fale com o responsável pelo acesso.',
    );

/** A conta que entrou usa um e-mail já cadastrado, mas o e-mail dela ainda não foi confirmado. */
export const emailNotVerified = () =>
    new DomainError(
        ErrorCode.EMAIL_NOT_VERIFIED,
        'Confirme seu e-mail para entrar: use “Esqueci minha senha” no login para confirmar o e-mail e definir a senha.',
    );

/** Não existe perfil com o id informado. */
export const profileNotFound = () => new DomainError(ErrorCode.NOT_FOUND, 'Pessoa não encontrada.');
