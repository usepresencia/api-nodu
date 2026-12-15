/**
 * Leitura do que o Prisma informa em `meta` quando uma restrição única é violada (P2002).
 *
 * @module unique-violation
 * @author presencia.com.br
 */

/**
 * Campos ou índice violados. Com o adaptador pg do Prisma 7 não há `target`: o índice vem em
 * `meta.driverAdapterError.cause.constraint.index` (ex.: `profiles_firebase_uid_key`).
 */
export function violatedUniqueFields(meta: Record<string, unknown> | undefined): string[] {
    const target = meta?.target;
    if (Array.isArray(target)) return target.filter((t): t is string => typeof t === 'string');
    if (typeof target === 'string') return [target];
    const adapter = meta?.driverAdapterError as
        { cause?: { constraint?: { index?: unknown } } } | undefined;
    const index = adapter?.cause?.constraint?.index;
    return typeof index === 'string' ? [index] : [];
}
