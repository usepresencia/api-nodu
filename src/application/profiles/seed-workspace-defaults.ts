/**
 * Semente dos dados de catálogo da empresa, feita quando ela ganha um perfil novo.
 *
 * @module seed-workspace-defaults
 * @author presencia.com.br
 */
import type { TransactionalRepositories } from '@/domain/repositories/unit-of-work.interface.js';

/** Cria os produtos e as regras de prazo padrão da empresa que ainda não os tem; idempotente. */
export async function seedWorkspaceDefaults(
    { products, deadlineRules }: Pick<TransactionalRepositories, 'products' | 'deadlineRules'>,
    workspaceId: string,
): Promise<void> {
    await products.seedDefaults(workspaceId);
    await deadlineRules.seedDefaults(workspaceId);
}
