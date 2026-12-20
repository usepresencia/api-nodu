/**
 * Exigência de nível em um painel para acessar a rota.
 *
 * @module require-panel.decorator
 * @author presencia.com.br
 */
import type { AccessLevel, Panel } from '@/domain/access/panel.js';
import { type CustomDecorator, SetMetadata } from '@nestjs/common';

/** Chave de metadado da exigência de painel. */
export const REQUIRED_PANEL_KEY = 'requiredPanel';

/** Painel e nível mínimo exigidos pela rota. */
export type PanelRequirement = { panel: Panel; level: AccessLevel };

/** Exige o nível no painel (padrão: leitura). */
export const RequirePanel = (panel: Panel, level: AccessLevel = 'read'): CustomDecorator<string> =>
    SetMetadata(REQUIRED_PANEL_KEY, { panel, level } satisfies PanelRequirement);
