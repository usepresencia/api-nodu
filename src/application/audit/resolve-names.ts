/**
 * Nomes das pessoas citadas no registro do sistema.
 *
 * @module resolve-names
 * @author presencia.com.br
 */
import type { IProfileRepository } from '@/domain/repositories/profile.repository.interface.js';

/** Id e nome de uma pessoa. */
export type PersonRef = { id: string; name: string };

/** Busca de uma vez os nomes dos ids informados que são da empresa (sem repetição, ignorando nulos), arquivados inclusive. */
export async function namesById(
    profiles: IProfileRepository,
    workspaceId: string,
    ids: readonly (string | null)[],
): Promise<Map<string, PersonRef>> {
    const wanted = [...new Set(ids.filter((id): id is string => id !== null))];
    return new Map(
        (await profiles.findNames(workspaceId, wanted)).map(person => [person.id, person]),
    );
}
