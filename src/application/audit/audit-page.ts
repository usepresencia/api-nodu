/**
 * Paginação e resolução das pessoas dos registros de auditoria.
 *
 * @module audit-page
 * @author presencia.com.br
 */
import { namesById } from '@/application/profiles/names-by-id.js';
import type { IProfileRepository } from '@/domain/repositories/profile.repository.interface.js';
/** Tamanho da página do registro. */
export const AUDIT_PAGE_SIZE = 80;
/** Resolve os nomes sem alterar a ordem nem o escopo dos registros. */
export async function withPeople<T, K extends string>(
    profiles: IProfileRepository,
    workspaceId: string,
    records: T[],
    idOf: (record: T) => string | null,
    field: K,
): Promise<(T & Record<K, { id: string; name: string } | null>)[]> {
    const names = await namesById(profiles, workspaceId, records.map(idOf));
    return records.map(
        record =>
            ({ ...record, [field]: names.get(idOf(record) ?? '') ?? null }) as T &
                Record<K, { id: string; name: string } | null>,
    );
}
