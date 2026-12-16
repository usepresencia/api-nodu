/**
 * Evento de acesso enviado pelo login central (webhook), com o vínculo como está na entrega.
 *
 * @module access-event
 * @author presencia.com.br
 */

/** Produto da NODU no catálogo do login central: só os eventos dele são aplicados. */
export const NODU_PRODUCT_ID = 'nodu';

/** Tipos de evento de acesso do login central. */
export const ACCESS_EVENT_TYPES = [
    'access.invited',
    'access.granted',
    'access.changed',
    'access.revoked',
] as const;

/** Um dos tipos de evento de acesso. */
export type AccessEventType = (typeof ACCESS_EVENT_TYPES)[number];

/**
 * Evento recebido. `role` e `status` são os do vínculo no momento da entrega (nulos quando o vínculo
 * não existe mais), não os de quando o evento nasceu: a entrega é pelo menos uma vez e pode vir fora
 * de ordem.
 */
export type AccessEvent = {
    id: string;
    /** Um dos `ACCESS_EVENT_TYPES`, ou um tipo novo do auth que a NODU ignora. */
    type: string;
    occurredAt: Date;
    productId: string;
    workspaceId: string;
    identityId: string | null;
    firebaseUid: string | null;
    email: string | null;
    name: string | null;
    role: string | null;
    status: string | null;
};

/** Se o tipo é um dos que a NODU conhece. */
export const isKnownEventType = (type: string): type is AccessEventType =>
    (ACCESS_EVENT_TYPES as readonly string[]).includes(type);

/** O que aconteceu com o evento na NODU. */
export type AccessEventOutcome = 'applied' | 'duplicate' | 'stale' | 'ignored';
