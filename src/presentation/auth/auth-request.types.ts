/**
 * Tipo da requisição depois da autenticação.
 *
 * @module auth-request.types
 * @author presencia.com.br
 */
import type { Profile } from '@/domain/profiles/profile.entity.js';
import type { Workspace } from '@/domain/workspace/workspace.js';
import type { Request } from 'express';

/** Requisição Express com o perfil e a empresa autenticados, gravados pelo guard. */
export type AuthenticatedRequest = Request & {
    profile?: Profile;
    workspace?: Workspace;
    /** Empresas NODU da pessoa (`noduMemberships`), com o nome de cada uma. */
    workspaces?: Workspace[];
};
