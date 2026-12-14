/**
 * Resumo de um erro para o log, sem mensagem nem dado pessoal.
 *
 * @module describe-error
 * @author presencia.com.br
 */

/** Nome do erro e, quando houver, o `code` em texto: `FirebaseAuthError (auth/insufficient-permission)`. */
export function describeError(error: unknown): string {
    const name = error instanceof Error ? error.name : typeof error;
    const code = (error as { code?: unknown } | null)?.code;
    return typeof code === 'string' ? `${name} (${code})` : name;
}
