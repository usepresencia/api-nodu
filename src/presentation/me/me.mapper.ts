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
import type { Brand } from '@/domain/settings/brand.js';
import type { Workspace } from '@/domain/workspace/workspace.js';

/** Corpo de `GET /me` e `PATCH /me`. */
export type MeResponse = {
    id: string;
    email: string;
    name: string;
    roles: Role[];
    panels: Record<Panel, AccessLevel | null>;
    financial: boolean;
    hiddenScreens: Screen[];
    workspace: Workspace;
    /** Empresas NODU da pessoa, em ordem alfabética do nome. */
    workspaces: Workspace[];
    /** Marca da empresa atual, com o padrão aplicado. */
    brand: Brand;
};

/** Monta a resposta do próprio perfil com os níveis de cada painel já calculados. */
export function toMeResponse(
    profile: Profile,
    workspace: Workspace,
    workspaces: readonly Workspace[],
    brand: Brand,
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
        brand,
    };
}
