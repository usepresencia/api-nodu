/**
 * Contrato de quem garante a conta da pessoa no login central (Firebase).
 *
 * @module identity-accounts.gateway
 * @author presencia.com.br
 */

/** Token de injeção do `IIdentityAccounts`. */
export const IDENTITY_ACCOUNTS = Symbol('IIdentityAccounts');

/** Contas do login central. */
export interface IIdentityAccounts {
    /**
     * Devolve a conta do e-mail; se não existe, cria uma com o e-mail verificado e sem senha
     * (a pessoa define a senha em "Esqueci minha senha").
     */
    ensureAccount(email: string, name: string): Promise<{ uid: string }>;
}
