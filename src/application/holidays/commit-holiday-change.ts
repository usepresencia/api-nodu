/**
 * Grava a inclusão e as mudanças de um feriado da empresa com a auditoria.
 *
 * @module commit-holiday-change
 * @author presencia.com.br
 */
import { commitLockedChange } from '@/application/audit/commit-locked-change.js';
import { entityAudit } from '@/application/audit/entity-audit.js';
import type { CompanyHoliday, HolidayChanges } from '@/domain/holidays/company-holiday.js';
import { holidayNotFound } from '@/domain/holidays/holiday.errors.js';
import type { IHolidayRepository } from '@/domain/repositories/holiday.repository.interface.js';
import type {
    IUnitOfWork,
    TransactionalRepositories,
} from '@/domain/repositories/unit-of-work.interface.js';

type HolidayRepositories = Pick<TransactionalRepositories, 'holidays' | 'audit'>;

const snapshot = ({ date, name, archivedAt }: CompanyHoliday) => ({ date, name, archivedAt });

/** Audita os campos de negócio da entidade. */
export const holidayAudit = entityAudit<CompanyHoliday>('holiday', snapshot);

/** Insere o feriado novo e audita a inclusão, na transação de quem chama. */
export async function insertHoliday(
    { holidays, audit }: HolidayRepositories,
    workspaceId: string,
    actorId: string,
    holiday: CompanyHoliday,
): Promise<void> {
    await holidays.insert(workspaceId, holiday);
    await audit.append(workspaceId, holidayAudit(actorId, null, holiday));
}

/** Grava só os campos que mudam e audita, na transação de quem chama, com a linha já travada. */
export async function updateHoliday(
    { holidays, audit }: HolidayRepositories,
    workspaceId: string,
    actorId: string,
    before: CompanyHoliday,
    changes: HolidayChanges,
): Promise<CompanyHoliday> {
    const after = { ...before, ...changes };
    await holidays.update(workspaceId, before.id, changes);
    await audit.append(workspaceId, holidayAudit(actorId, before, after));
    return after;
}

/**
 * Numa só transação, trava e lê o feriado, pergunta a `decide` o que muda (nulo: nada a gravar),
 * grava só esses campos e audita.
 *
 * @throws DomainError `NOT_FOUND` se a empresa não tem o feriado
 */
export function changeHoliday(
    unitOfWork: IUnitOfWork,
    workspaceId: string,
    actorId: string,
    id: string,
    decide: (
        before: CompanyHoliday,
        holidays: IHolidayRepository,
    ) => Promise<HolidayChanges | null>,
): Promise<CompanyHoliday> {
    return unitOfWork.run(repos =>
        commitLockedChange({
            lock: () => repos.holidays.lock(workspaceId, id),
            notFound: holidayNotFound,
            decide: before => decide(before, repos.holidays),
            write: async (before, changes) => {
                const after = { ...before, ...changes };
                await repos.holidays.update(workspaceId, before.id, changes);
                return after;
            },
            audit: (before, after) =>
                repos.audit.append(workspaceId, holidayAudit(actorId, before, after)),
        }),
    );
}
