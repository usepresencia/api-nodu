/**
 * Resposta das rotas de versões.
 *
 * @module versions.mapper
 * @author presencia.com.br
 */
import type { VersionItem } from '@/application/versions/list-versions.service.js';

/** Uma versão do histórico; a versão 0 ("Padrão") vem sem data nem autor. */
export type VersionResponse = {
    version: number;
    value: unknown;
    restoredFrom: number | null;
    createdAt: string | null;
    authorName: string | null;
};

/** Monta a resposta de uma versão, com a data em ISO. */
export function toVersionResponse(item: VersionItem): VersionResponse {
    return {
        version: item.version,
        value: item.value,
        restoredFrom: item.restoredFrom,
        createdAt: item.createdAt?.toISOString() ?? null,
        authorName: item.authorName,
    };
}
