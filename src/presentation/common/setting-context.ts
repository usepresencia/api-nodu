/**
 * Contexto dos valores padrão de configurações.
 *
 * @module setting-context
 * @author presencia.com.br
 */
import type { Workspace } from '@/domain/workspace/workspace.js';
/** Contexto pelo nome atual da empresa autenticada. */
export const settingContextOf = (workspace: Workspace) => ({ workspaceName: workspace.name });
