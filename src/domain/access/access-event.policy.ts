/**
 * Seleção dos eventos relevantes para o acesso à NODU.
 * @module access-event.policy
 * @author presencia.com.br
 */
import { parseWorkspaceId } from '@/domain/workspace/workspace-id.js';
import { type AccessEvent, isKnownEventType, NODU_PRODUCT_ID } from './access-event.js';
import { isRole } from './role.js';
/** Resolve eventos que alteram acesso no produto. */
export function relevantAccessEvent(event: AccessEvent) {
    const identityId = event.identityId;
    const workspaceId = parseWorkspaceId(event.workspaceId);
    if (
        !workspaceId ||
        event.productId !== NODU_PRODUCT_ID ||
        !isKnownEventType(event.type) ||
        event.type === 'access.invited' ||
        !identityId
    ) {
        return null;
    }
    const active = event.status === 'active';
    if (active && !isRole(event.role)) return null;

    return { workspaceId, identityId, active };
}
