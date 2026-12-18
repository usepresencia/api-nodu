/**
 * Id da empresa (workspace) no login central: UUID v4.
 *
 * @module workspace-id
 * @author presencia.com.br
 */

import { isUuidV4 } from '@/domain/shared/uuid.js';

/** O id da empresa se for um UUID v4; nulo para qualquer outro valor. */
export function parseWorkspaceId(value: unknown): string | null {
    return isUuidV4(value) ? value.toLowerCase() : null;
}
