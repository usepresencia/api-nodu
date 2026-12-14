/**
 * Contrato de persistência do registro de acessos.
 *
 * @module access-log.repository.interface
 * @author presencia.com.br
 */

/** Token de injeção do `IAccessLogRepository`. */
export const ACCESS_LOG_REPOSITORY = Symbol('IAccessLogRepository');

/** Um acesso a registrar: login da equipe ou abertura do link do cliente. */
export type AccessEntry = {
    kind: 'login' | 'portal';
    who: 'team' | 'client';
    profileId: string | null;
    device: string;
    ipPrefix: string | null;
    city: null;
    region: null;
    country: null;
};

/** Acesso já gravado, com identificador e hora. */
export type AccessRecord = Omit<AccessEntry, 'city' | 'region' | 'country'> & {
    id: string;
    occurredAt: Date;
    city: string | null;
    region: string | null;
    country: string | null;
};

/** Registro somente inserção: não há como alterar nem apagar uma linha. */
export interface IAccessLogRepository {
    /**
     * Grava o acesso, salvo se já há um igual (mesmo tipo, quem, perfil, aparelho e prefixo de IP) desde `since`.
     *
     * @returns `true` se gravou
     */
    recordUnlessRecent(entry: AccessEntry, since: Date): Promise<boolean>;
    /** Os últimos acessos, do mais novo para o mais antigo. */
    latest(limit: number): Promise<AccessRecord[]>;
}
