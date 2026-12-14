/**
 * Resposta das rotas do registro do sistema.
 *
 * @module audit.mapper
 * @author presencia.com.br
 */
import type { AccessItem } from '@/application/audit/list-accesses.service.js';
import type { ChangeItem } from '@/application/audit/list-changes.service.js';

/** Alteração como a tela do registro a enxerga; `before` e `after` seguem crus. */
export type ChangeResponse = {
    id: string;
    createdAt: string;
    actor: { id: string; name: string } | null;
    origin: string;
    entity: string;
    entityId: string;
    action: string;
    before: Record<string, unknown> | null;
    after: Record<string, unknown>;
};

/** Acesso como a tela do registro o enxerga. */
export type AccessResponse = {
    id: string;
    occurredAt: string;
    kind: string;
    who: string;
    profile: { id: string; name: string } | null;
    city: string | null;
    region: string | null;
    country: string | null;
    device: string;
    ipPrefix: string | null;
};

/** Monta a resposta de uma alteração. */
export function toChangeResponse(item: ChangeItem): ChangeResponse {
    return {
        id: item.id,
        createdAt: item.createdAt.toISOString(),
        actor: item.actor,
        origin: item.origin,
        entity: item.entity,
        entityId: item.entityId,
        action: item.action,
        before: item.before,
        after: item.after,
    };
}

/** Monta a resposta de um acesso. */
export function toAccessResponse(item: AccessItem): AccessResponse {
    return {
        id: item.id,
        occurredAt: item.occurredAt.toISOString(),
        kind: item.kind,
        who: item.who,
        profile: item.profile,
        city: item.city,
        region: item.region,
        country: item.country,
        device: item.device,
        ipPrefix: item.ipPrefix,
    };
}
