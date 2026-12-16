/**
 * Id da empresa (workspace) no login central: UUID v4.
 *
 * @module workspace-id
 * @author presencia.com.br
 */

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** O id da empresa se for um UUID v4; nulo para qualquer outro valor. */
export function parseWorkspaceId(value: unknown): string | null {
    return typeof value === 'string' && UUID_V4.test(value) ? value.toLowerCase() : null;
}
