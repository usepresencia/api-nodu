/**
 * Política compartilhada de escrita dos recursos versionados.
 *
 * @module assert-can-write
 * @author presencia.com.br
 */
import type { Role } from '@/domain/access/role.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { subjectWriteForbidden } from '@/domain/versions/version.errors.js';
/** Escrita exclusiva de proprietário. */
export const OWNER_ONLY: readonly Role[] = ['owner'];
/** Exige um dos papéis declarados pelo recurso. */
export function assertCanWrite(profile: Profile | undefined, writers: readonly Role[]): void {
    if (!profile || !writers.some(role => profile.roles.includes(role)))
        throw subjectWriteForbidden();
}
