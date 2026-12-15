/**
 * Testes da conferência da assinatura do webhook de acesso.
 *
 * @module webhook-signature.spec
 * @author presencia.com.br
 */
import { verifyWebhookSignature } from '@/presentation/access-events/webhook-signature.js';
import { createHmac } from 'node:crypto';

const SECRET = 's'.repeat(40);
const BODY = '{"id":"e1","type":"access.granted"}';
const NOW = new Date('2026-12-15T12:00:00.000Z');
const unix = (date: Date) => Math.floor(date.getTime() / 1000);

const sign = (body: string, secret = SECRET, t = unix(NOW)) =>
    `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;

describe('verifyWebhookSignature', () => {
    it('assinatura válida passa', () => {
        expect(verifyWebhookSignature(BODY, sign(BODY), [SECRET], NOW)).toBe(true);
    });

    it.each([
        ['corpo alterado', sign(BODY), BODY.replace('e1', 'e2')],
        ['segredo errado', sign(BODY, 'x'.repeat(40)), BODY],
        ['t a mais de 5 minutos no passado', sign(BODY, SECRET, unix(NOW) - 301), BODY],
        ['t a mais de 5 minutos no futuro', sign(BODY, SECRET, unix(NOW) + 301), BODY],
        ['cabeçalho ausente', undefined, BODY],
        ['cabeçalho sem v1', `t=${unix(NOW)}`, BODY],
        ['v1 com tamanho diferente', `t=${unix(NOW)},v1=abc`, BODY],
        ['t não numérico', `t=agora,v1=${'0'.repeat(64)}`, BODY],
    ])('%s é recusado', (_name, header, body) => {
        expect(verifyWebhookSignature(body, header, [SECRET], NOW)).toBe(false);
    });

    it('durante a rotação, a assinatura com o segredo anterior também passa', () => {
        const previous = 'p'.repeat(40);
        expect(verifyWebhookSignature(BODY, sign(BODY, previous), [SECRET, previous], NOW)).toBe(
            true,
        );
        expect(verifyWebhookSignature(BODY, sign(BODY, previous), [SECRET], NOW)).toBe(false);
    });

    it('t dentro de 5 minutos passa', () => {
        const t = unix(NOW) - 299;
        expect(verifyWebhookSignature(BODY, sign(BODY, SECRET, t), [SECRET], NOW)).toBe(true);
    });
});
