/**
 * Contrato dos eventos de acesso já recebidos, para aplicar cada um uma vez e em ordem.
 *
 * @module access-event.repository.interface
 * @author presencia.com.br
 */

/** Eventos de acesso já recebidos do login central. */
export interface IAccessEventRepository {
    /**
     * Registra o evento; devolve falso se o id já estava registrado. Na mesma transação, uma entrega
     * simultânea do mesmo evento espera esta terminar.
     */
    record(event: { id: string; identityId: string; occurredAt: Date }): Promise<boolean>;
    /** Instante do evento mais recente já registrado da pessoa, fora o `exceptId`, ou nulo. */
    latestOccurredAt(identityId: string, exceptId?: string): Promise<Date | null>;
    /**
     * Apaga os registros anteriores a `before`, menos o mais recente de cada pessoa (o que o controle
     * de ordem consulta). Devolve quantos apagou.
     */
    prune(before: Date): Promise<number>;
}
