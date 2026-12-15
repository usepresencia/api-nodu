/**
 * Lista de e-mails que nascem proprietários no primeiro acesso.
 *
 * @module initial-owners
 * @author presencia.com.br
 */

/** Token de injeção do valor bruto de `INITIAL_OWNER_EMAILS`. */
export const INITIAL_OWNER_EMAILS = Symbol('INITIAL_OWNER_EMAILS');

/** Converte `INITIAL_OWNER_EMAILS` (separados por vírgula) em e-mails minúsculos. */
export function parseInitialOwners(raw: string | undefined): Set<string> {
    return new Set(
        (raw ?? '')
            .split(',')
            .map(email => email.trim().toLowerCase())
            .filter(Boolean),
    );
}
