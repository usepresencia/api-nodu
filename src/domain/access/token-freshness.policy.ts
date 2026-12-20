/**
 * Validação temporal dos tokens após mudanças de vínculo.
 * @module token-freshness.policy
 * @author presencia.com.br
 */
import { accessChangedSinceLogin } from './access.errors.js';
/** Recusa token anterior à mudança de vínculo com tolerância de um segundo. */
export function assertTokenIsCurrent(issuedAt: Date | null, latest: Date | null): void {
    if (issuedAt && latest && latest.getTime() >= issuedAt.getTime() + 1000)
        throw accessChangedSinceLogin();
}
