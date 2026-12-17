/**
 * Contrato de persistência das regras de prazo. Todo método recebe a empresa (`workspaceId`) como
 * primeiro argumento e só enxerga as regras dela.
 *
 * @module deadline-rule.repository.interface
 * @author presencia.com.br
 */
import type { DeadlineRule } from '@/domain/deadline-rules/deadline-rule.js';

/** Token de injeção do `IDeadlineRuleRepository`. */
export const DEADLINE_RULE_REPOSITORY = Symbol('IDeadlineRuleRepository');

/** Persistência das regras de prazo, separadas por empresa; uma regra nunca é apagada. */
export interface IDeadlineRuleRepository {
    /** Regras da empresa, arquivadas ou não, por criação, nome e id. */
    list(workspaceId: string, filter: { archived: boolean }): Promise<DeadlineRule[]>;
    /** Regra da empresa pelo id, ou nulo (inclusive se o id é de outra empresa). */
    findById(workspaceId: string, id: string): Promise<DeadlineRule | null>;
    /** Como `findById`, travando a linha até o fim da transação. */
    lock(workspaceId: string, id: string): Promise<DeadlineRule | null>;
    /** Grava uma regra nova na empresa. */
    insert(workspaceId: string, rule: DeadlineRule): Promise<void>;
    /**
     * Grava o valor e a versão de uma regra da empresa (o evento, o padrão e o arquivamento não mudam).
     *
     * @throws Error se a regra não é da empresa
     */
    save(workspaceId: string, rule: DeadlineRule): Promise<void>;
    /**
     * Grava só o arquivamento da regra da empresa (nulo desarquiva).
     *
     * @throws Error se a regra não é da empresa
     */
    setArchivedAt(workspaceId: string, id: string, archivedAt: Date | null): Promise<void>;
    /** Cria as regras iniciais se a empresa não tem nenhuma; só é seguro dentro da unidade de trabalho. */
    seedDefaults(workspaceId: string): Promise<void>;
}
