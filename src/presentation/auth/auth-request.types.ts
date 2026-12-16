/**
 * Tipo da requisição depois da autenticação.
 *
 * @module auth-request.types
 * @author presencia.com.br
 */
import type { Profile } from '@/domain/profiles/profile.entity.js';
import type { Request } from 'express';

/** Empresa (workspace) do token. */
export type RequestWorkspace = { id: string; name: string };

/** Requisição Express com o perfil e a empresa autenticados, gravados pelo guard. */
export type AuthenticatedRequest = Request & {
    profile?: Profile;
    workspace?: RequestWorkspace;
    /** Empresas NODU da pessoa (`noduMemberships`), com o nome de cada uma. */
    workspaces?: RequestWorkspace[];
};
