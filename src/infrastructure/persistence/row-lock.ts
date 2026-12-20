/**
 * Locks de linha por empresa em tabelas permitidas.
 *
 * @module row-lock
 * @author presencia.com.br
 */
import { Prisma } from '@prisma/client';
/** Trava uma linha da empresa em uma tabela permitida. */
export async function lockRow(
    db: Prisma.TransactionClient,
    table: 'holidays' | 'deadline_rules',
    workspaceId: string,
    id: string,
): Promise<void> {
    const name = table === 'holidays' ? Prisma.sql`holidays` : Prisma.sql`deadline_rules`;
    await db.$queryRaw`SELECT id FROM ${name} WHERE id = ${id}::uuid AND workspace_id = ${workspaceId}::uuid FOR UPDATE`;
}
