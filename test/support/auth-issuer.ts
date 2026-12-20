/**
 * Emissor OIDC local para os testes: publica as chaves e assina access tokens.
 *
 * @module auth-issuer
 * @author presencia.com.br
 */
import { generateKeyPairSync, sign } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** Sobe o emissor em uma porta livre; claims ou cabeçalho com `undefined` são omitidos. */
export async function startTestIssuer() {
    const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const keys = [{ ...publicKey.export({ format: 'jwk' }), kid: 'test', alg: 'RS256' }];
    const server = createServer((_request, response) => {
        response.writeHead(200, { 'content-type': 'application/json' });
        response.end(JSON.stringify({ keys }));
    }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    server.unref();
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    return {
        url,
        sign(claims: Record<string, unknown>, header: Record<string, unknown> = {}): string {
            const now = Math.floor(Date.now() / 1000);
            const body = [
                encode({ alg: 'RS256', typ: 'at+jwt', kid: 'test', ...header }),
                encode({
                    iss: url,
                    aud: 'api-nodu',
                    client_id: 'web-nodu',
                    scope: 'api',
                    iat: now,
                    exp: now + 600,
                    ...claims,
                }),
            ].join('.');
            return `${body}.${sign('sha256', Buffer.from(body), privateKey).toString('base64url')}`;
        },
    };
}
