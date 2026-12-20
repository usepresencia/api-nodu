/**
 * Validação de identificadores UUID v4.
 *
 * @module uuid
 * @author presencia.com.br
 */
/** Confere um UUID v4. */
export const isUuidV4 = (value: unknown): value is string =>
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
