/**
 * Regras do nome exibido de um perfil.
 *
 * @module profile-name
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';

const MIN_LENGTH = 2;
const MAX_LENGTH = 80;

/**
 * Valida o nome informado pela pessoa: sem espaços nas pontas, de 2 a 80 caracteres.
 *
 * @throws DomainError `PROFILE_NAME_INVALID` fora do tamanho permitido
 */
export function parseProfileName(raw: string): string {
    const name = raw.trim();
    if (name.length < MIN_LENGTH || name.length > MAX_LENGTH) {
        throw new DomainError(
            ErrorCode.PROFILE_NAME_INVALID,
            'O nome precisa ter de 2 a 80 caracteres.',
        );
    }
    return name;
}

/** Nome inicial do perfil: o nome do token ou a parte do e-mail antes do `@`, até 80 caracteres. */
export function displayNameFrom(name: string | undefined, email: string): string {
    const fromToken = name?.trim();
    const chosen = fromToken ? fromToken : email.split('@')[0];
    return chosen.slice(0, MAX_LENGTH);
}
