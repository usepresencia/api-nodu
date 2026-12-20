/**
 * Fábricas de erros das políticas de acesso.
 * @module access.errors
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
/** Cria a recusa de acesso. */
export const accessNotGranted = () =>
    new DomainError(
        ErrorCode.ACCESS_NOT_GRANTED,
        'Você não tem acesso à NODU. Fale com o responsável pelo acesso.',
    );
/** Cria a recusa de acesso. */
export const emailMissing = () =>
    new DomainError(
        ErrorCode.ACCESS_NOT_GRANTED,
        'Sua conta não informou um e-mail. Fale com o responsável pelo acesso.',
    );
/** Cria a recusa de acesso. */
export const accessChangedSinceLogin = () =>
    new DomainError(
        ErrorCode.ACCESS_NOT_GRANTED,
        'Seu acesso mudou depois deste login. Saia e entre de novo.',
    );
/** Cria a recusa de acesso. */
export const emailOwnedByOtherAccess = () =>
    new DomainError(
        ErrorCode.ACCESS_NOT_GRANTED,
        'Este e-mail já pertence a outro acesso na NODU. Fale com o responsável pelo acesso.',
    );
/** Cria a recusa de acesso. */
export const accessBlocked = () =>
    new DomainError(
        ErrorCode.ACCESS_NOT_GRANTED,
        'Seu acesso ainda não foi liberado. Fale com o responsável pelo acesso.',
    );
/** Cria a recusa de acesso. */
export const selfLockout = () =>
    new DomainError(
        ErrorCode.CONFLICT,
        'Você não pode tirar o seu próprio acesso de proprietário.',
    );
