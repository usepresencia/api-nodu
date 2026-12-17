/**
 * Conversão dos registros de access-log entre domínio e Prisma.
 *
 * @module access-log.prisma.mapper
 * @author presencia.com.br
 */
import type {
    AccessEntry,
    AccessRecord,
} from '@/domain/repositories/access-log.repository.interface.js';
import type { AccessLog } from '@prisma/client';
/** Converte a entrada nos dados de gravação do acesso. */
export function toPersistence(workspaceId: string, entry: AccessEntry) {
    return { ...entry, workspaceId };
}
/** Converte a linha de acesso no registro de domínio. */
export function toDomain(row: AccessLog): AccessRecord {
    return { ...row };
}
