/**
 * Conferência da assinatura do webhook de acesso do login central.
 *
 * @module webhook-signature
 * @author presencia.com.br
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

/** Nome do cabeçalho com a assinatura. */
export const SIGNATURE_HEADER = 'x-presencia-signature';

const TOLERANCE_SECONDS = 5 * 60;

/**
 * Confere `t=<unix>,v1=<hex hmac-sha256(segredo, "<t>.<corpo>")>` sobre o corpo cru: o `t` precisa
 * estar a até 5 minutos de `now` e a comparação é em tempo constante. Vale qualquer um dos `secrets`
 * (o atual e, durante uma troca, o anterior).
 */
export function verifyWebhookSignature(
    body: string,
    header: string | undefined,
    secrets: readonly string[],
    now: Date,
): boolean {
    if (!header) return false;
    const parts = new Map(
        header.split(',').map(part => {
            const at = part.indexOf('=');
            return [part.slice(0, at).trim(), part.slice(at + 1).trim()] as const;
        }),
    );
    const t = parts.get('t');
    const v1 = parts.get('v1');
    if (!t || !v1 || !/^\d{1,12}$/.test(t)) return false;
    if (Math.abs(now.getTime() / 1000 - Number(t)) > TOLERANCE_SECONDS) return false;
    const received = Buffer.from(v1, 'hex');
    return secrets.some(secret => {
        const expected = createHmac('sha256', secret).update(`${t}.${body}`).digest();
        return received.length === expected.length && timingSafeEqual(received, expected);
    });
}
