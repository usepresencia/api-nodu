/**
 * Normalização do e-mail dos perfis.
 * @module profile-email
 * @author presencia.com.br
 */
/** Normaliza o endereço recebido na identidade. */
export const normalizeEmail = (email: string): string => email.trim().toLowerCase();
