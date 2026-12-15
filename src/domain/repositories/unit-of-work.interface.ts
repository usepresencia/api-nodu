/**
 * Contrato da unidade de trabalho: várias gravações numa só transação.
 *
 * @module unit-of-work.interface
 * @author presencia.com.br
 */
import type { IAccessEventRepository } from '@/domain/repositories/access-event.repository.interface.js';
import type { IAuditLogRepository } from '@/domain/repositories/audit-log.repository.interface.js';
import type { IProfileRepository } from '@/domain/repositories/profile.repository.interface.js';

/** Token de injeção do `IUnitOfWork`. */
export const UNIT_OF_WORK = Symbol('IUnitOfWork');

/** Repositórios ligados à mesma transação. */
export type TransactionalRepositories = {
    profiles: IProfileRepository;
    audit: IAuditLogRepository;
    accessEvents: IAccessEventRepository;
};

/** Executa o trabalho numa transação: se ele lançar, nada do que gravou permanece. */
export interface IUnitOfWork {
    run<T>(work: (repos: TransactionalRepositories) => Promise<T>): Promise<T>;
}
