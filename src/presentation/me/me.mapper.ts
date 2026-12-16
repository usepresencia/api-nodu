/**
 * Resposta das rotas do próprio perfil.
 *
 * @module me.mapper
 * @author presencia.com.br
 */
import { canSeeFinancial, panelLevel } from '@/domain/access/access.policy.js';
import { type AccessLevel, type Panel, PANELS } from '@/domain/access/panel.js';
import type { Role } from '@/domain/access/role.js';
import type { Screen } from '@/domain/access/screen.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';

/** Empresa (workspace) que usa a NODU. */
export type MeWorkspace = { id: string; name: string };

/** Corpo de `GET /me` e `PATCH /me`. */
export type MeResponse = {
    id: string;
    email: string;
    name: string;
    roles: Role[];
    panels: Record<Panel, AccessLevel | null>;
    financial: boolean;
    hiddenScreens: Screen[];
    workspace: MeWorkspace;
    /** Empresas NODU da pessoa, em ordem alfabética do nome. */
    workspaces: MeWorkspace[];
};

/** Monta a resposta do próprio perfil com os níveis de cada painel já calculados. */
export function toMeResponse(
    profile: Profile,
    workspace: MeWorkspace,
    workspaces: readonly MeWorkspace[],
): MeResponse {
    const panels = Object.fromEntries(
        PANELS.map(panel => [panel, panelLevel(profile.roles, panel, profile.hiddenScreens)]),
    ) as Record<Panel, AccessLevel | null>;
    return {
        id: profile.id,
        email: profile.email,
        name: profile.name,
        roles: [...profile.roles],
        panels,
        financial: canSeeFinancial(profile.roles, profile.hiddenScreens),
        hiddenScreens: [...profile.hiddenScreens],
        workspace,
        workspaces: [...workspaces].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    };
}
