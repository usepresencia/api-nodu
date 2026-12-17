/**
 * Verificação de pertencimento de registros à empresa.
 *
 * @module workspace-ownership
 * @author presencia.com.br
 */
/** Confere se a atualização alcançou um registro da empresa. */
export function assertUpdatedInWorkspace(count: number, what: string): void {
    if (count === 0) throw new Error(`${what} não pertence à empresa informada.`);
}
