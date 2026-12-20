/**
 * Monta a auditoria de uma mudança de perfil a partir do estado lido e do atual.
 *
 * @module profile-audit
 * @author presencia.com.br
 */
import { type AuditEntry, type AuditOrigin, auditOf } from '@/domain/audit/audit-entry.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';

/** Entrada de auditoria do perfil: `insert` se nunca foi lido do banco, `update` caso contrário. */
export function profileAudit(
    profile: Profile,
    actorId: string | null,
    origin: AuditOrigin = 'user',
): AuditEntry {
    return auditOf({
        actorId,
        origin,
        entity: 'profiles',
        entityId: profile.id,
        before: profile.persistedProps(),
        after: profile.toProps(),
    });
}
