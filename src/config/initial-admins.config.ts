/**
 * Lista de e-mails que nascem administradores no primeiro acesso.
 *
 * @module initial-admins.config
 * @author presencia.com.br
 */

/** Token de injeção do valor bruto de `INITIAL_ADMIN_EMAILS`. */
export const INITIAL_ADMIN_EMAILS = Symbol('INITIAL_ADMIN_EMAILS');

/** Converte `INITIAL_ADMIN_EMAILS` (separados por vírgula) em e-mails minúsculos. */
export function parseInitialAdmins(raw: string | undefined): Set<string> {
    return new Set(
        (raw ?? '')
            .split(',')
            .map(email => email.trim().toLowerCase())
            .filter(Boolean),
    );
}
