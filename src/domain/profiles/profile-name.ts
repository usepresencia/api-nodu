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

const fitted = (value: string | undefined) => (value ?? '').trim().slice(0, MAX_LENGTH).trim();

/**
 * Nome inicial do perfil, sempre válido: o nome do token, senão a parte do e-mail antes do `@`,
 * senão o e-mail inteiro, cortados em 80 caracteres sem espaços nas pontas.
 */
export function displayNameFrom(name: string | undefined, email: string): string {
    const candidates = [name, email.split('@')[0], email].map(fitted);
    return candidates.find(candidate => candidate.length >= MIN_LENGTH) ?? fitted(email);
}
