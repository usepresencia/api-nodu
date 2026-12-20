/**
 * Garantia de que o guard de autenticação rodou antes do controller.
 *
 * @module authenticated
 * @author presencia.com.br
 */

/** Valor gravado pelo guard; ausente é rota sem o guard, erro de programação (vira 500, não é mascarado). */
export function authenticated<T>(value: T | undefined): T {
    if (value === undefined) {
        throw new Error('Rota sem autenticação: o guard não gravou os dados na requisição.');
    }
    return value;
}
