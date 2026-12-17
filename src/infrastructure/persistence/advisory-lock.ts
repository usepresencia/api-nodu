/**
 * Locks transacionais por chave no PostgreSQL.
 *
 * @module advisory-lock
 * @author presencia.com.br
 */
import type { Prisma } from '@prisma/client';
/** Trava uma chave até o fim da transação. */
export async function advisoryXactLock(db: Prisma.TransactionClient, key: string): Promise<void> {
    await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
}
/** Tenta obter a chave sem esperar pela outra transação. */
export async function tryAdvisoryXactLock(
    db: Prisma.TransactionClient,
    key: string,
): Promise<boolean> {
    const [{ locked }] = await db.$queryRaw<
        { locked: boolean }[]
    >`SELECT pg_try_advisory_xact_lock(hashtextextended(${key}, 0)) AS locked`;
    return locked;
}
