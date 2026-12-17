/**
 * Leitura do que o Prisma informa em `meta` quando uma restrição única é violada (P2002).
 *
 * @module unique-violation
 * @author presencia.com.br
 */

import { Prisma } from '@prisma/client';

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

/**
 * Campos ou índice violados.
 *
 * Esta é a única dependência do formato interno do erro do adaptador pg do Prisma 7, que não envia
 * `meta.target`: o índice vem em `meta.driverAdapterError.cause.constraint.index` (ex.:
 * `profiles_firebase_uid_key`). Formato observado no e2e `profile-repository` ("conta do login
 * central já ligada a outro perfil"), que serve de canário se o adaptador mudar. Formato
 * desconhecido devolve lista vazia, e quem chama trata como erro inesperado.
 */
export function violatedUniqueFields(meta: unknown): string[] {
    if (!isRecord(meta)) return [];
    const { target, driverAdapterError } = meta;
    if (Array.isArray(target)) return target.filter((t): t is string => typeof t === 'string');
    if (typeof target === 'string') return [target];
    if (!isRecord(driverAdapterError) || !isRecord(driverAdapterError.cause)) return [];
    const { constraint } = driverAdapterError.cause;
    return isRecord(constraint) && typeof constraint.index === 'string' ? [constraint.index] : [];
}

/** Reconhece violação única, opcionalmente de um índice específico. */
export function isUniqueViolation(error: unknown, index?: string): boolean {
    return (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002' &&
        (index === undefined || violatedUniqueFields(error.meta).includes(index))
    );
}
