/**
 * Entrada de log de erro de requisição: só campos conhecidos, nunca cabeçalho nem corpo.
 *
 * @module request-log
 * @author presencia.com.br
 */

/** Dados aceitos para montar a entrada de log de um pedido que falhou. */
export interface ErrorLogInput {
    correlationId: string;
    method: string;
    /** Caminho ou URL do pedido; a query string é descartada. */
    route: string;
    status: number;
    code: string;
    error?: unknown;
}

/** Monta a entrada de log; `name` e `stack` do erro entram só em 5xx. */
export function errorLogEntry(input: ErrorLogInput): Record<string, unknown> {
    const entry: Record<string, unknown> = {
        correlationId: input.correlationId,
        method: input.method,
        route: input.route.split('?')[0],
        status: input.status,
        code: input.code,
    };
    if (input.status >= 500 && input.error instanceof Error) {
        entry.name = input.error.name;
        entry.stack = input.error.stack;
    }
    return entry;
}
