/**
 * Extração do access token do cabeçalho `Authorization`.
 *
 * @module bearer-token
 * @author presencia.com.br
 */
import { UnauthorizedException } from '@nestjs/common';

/**
 * Extrai o token de `Authorization: Bearer <token>`.
 *
 * @throws UnauthorizedException se o cabeçalho estiver ausente, malformado ou vazio
 */
export function extractBearerToken(header: string | undefined): string {
    const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) throw new UnauthorizedException('Entre novamente para continuar.');
    return token;
}
