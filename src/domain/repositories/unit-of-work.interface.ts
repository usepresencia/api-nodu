/**
 * Contrato da unidade de trabalho: várias gravações numa só transação.
 *
 * @module unit-of-work.interface
 * @author presencia.com.br
 */
import type { IAccessEventRepository } from '@/domain/repositories/access-event.repository.interface.js';
import type { IAuditLogRepository } from '@/domain/repositories/audit-log.repository.interface.js';
import type { IDeadlineRuleRepository } from '@/domain/repositories/deadline-rule.repository.interface.js';
import type { IHolidayRepository } from '@/domain/repositories/holiday.repository.interface.js';
import type { IProductMethodRepository } from '@/domain/repositories/product-method.repository.interface.js';
import type { IProductRepository } from '@/domain/repositories/product.repository.interface.js';
import type { IProfileRepository } from '@/domain/repositories/profile.repository.interface.js';
import type { ISettingRepository } from '@/domain/repositories/setting.repository.interface.js';
import type { IVersionRepository } from '@/domain/repositories/version.repository.interface.js';

/** Token de injeção do `IUnitOfWork`. */
export const UNIT_OF_WORK = Symbol('IUnitOfWork');

/** Repositórios ligados à mesma transação. */
export type TransactionalRepositories = {
    profiles: IProfileRepository;
    audit: IAuditLogRepository;
    accessEvents: IAccessEventRepository;
    settings: ISettingRepository;
    versions: IVersionRepository;
    products: IProductRepository;
    productMethods: IProductMethodRepository;
    holidays: IHolidayRepository;
    deadlineRules: IDeadlineRuleRepository;
};

/** Executa o trabalho numa transação: se ele lançar, nada do que gravou permanece. */
export interface IUnitOfWork {
    /** O escopo de identidade serializa o trabalho antes das leituras, mesmo sem perfil existente. */
    run<T>(
        work: (repos: TransactionalRepositories) => Promise<T>,
        identity?: { workspaceId: string; identityId: string },
    ): Promise<T>;
}
