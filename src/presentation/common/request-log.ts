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

/**
 * Só os frames da pilha: descarta o cabeçalho `Nome: mensagem`, que pode ter segredo. Quando a pilha
 * começa pelo cabeçalho exato, corta esse prefixo (a mensagem pode ter linhas parecidas com frames);
 * senão cai no corte pelo primeiro `    at `.
 */
function framesOnly(error: Error): string {
    const stack = error.stack ?? '';
    const candidates = error.message
        ? [`${error.name}: ${error.message}`]
        : [`${error.name}: `, error.name];
    for (const header of candidates) {
        if (!stack.startsWith(header)) continue;
        const rest = stack.slice(header.length);
        if (rest === '') return '';
        if (rest.startsWith('\n')) return rest.slice(1);
    }
    const lines = stack.split('\n');
    const first = lines.findIndex(line => /^\s+at\s/.test(line));
    return first === -1 ? '' : lines.slice(first).join('\n');
}

/** Monta a entrada de log; `name` e os frames da pilha (sem a mensagem) entram só em 5xx; se a exceção não é Error, só o `typeof`. */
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
        entry.stack = framesOnly(input.error);
    } else if (input.status >= 500 && input.error !== undefined) {
        entry.errorType = typeof input.error;
    }
    return entry;
}
