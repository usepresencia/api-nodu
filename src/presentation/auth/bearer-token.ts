/**
 * Extração do access token do cabeçalho `Authorization`.
 *
 * @module bearer-token
 * @author presencia.com.br
 */
import { sessionExpired } from '@/domain/auth/auth.errors.js';

/**
 * Extrai o token de `Authorization: Bearer <token>`.
 *
 * @throws DomainError se o cabeçalho estiver ausente, malformado ou vazio
 */
export function extractBearerToken(header: string | undefined): string {
    const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) throw sessionExpired();
    return token;
}
