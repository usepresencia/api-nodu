/**
 * Grava a inclusão e as mudanças de um feriado da empresa com a auditoria.
 *
 * @module commit-holiday-change
 * @author presencia.com.br
 */
import { auditOf } from '@/domain/audit/audit-entry.js';
import type { CompanyHoliday, HolidayChanges } from '@/domain/holidays/company-holiday.js';
import { holidayNotFound } from '@/domain/holidays/holiday.errors.js';
import type { IHolidayRepository } from '@/domain/repositories/holiday.repository.interface.js';
import type {
    IUnitOfWork,
    TransactionalRepositories,
} from '@/domain/repositories/unit-of-work.interface.js';

type HolidayRepositories = Pick<TransactionalRepositories, 'holidays' | 'audit'>;

const snapshot = ({ date, name, archivedAt }: CompanyHoliday) => ({ date, name, archivedAt });

const auditEntry = (actorId: string, before: CompanyHoliday | null, after: CompanyHoliday) =>
    auditOf({
        actorId,
        origin: 'user',
        entity: 'holiday',
        entityId: after.id,
        before: before && snapshot(before),
        after: snapshot(after),
    });

/** Insere o feriado novo e audita a inclusão, na transação de quem chama. */
export async function insertHoliday(
    { holidays, audit }: HolidayRepositories,
    workspaceId: string,
    actorId: string,
    holiday: CompanyHoliday,
): Promise<void> {
    await holidays.insert(workspaceId, holiday);
    await audit.append(workspaceId, auditEntry(actorId, null, holiday));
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
    await audit.append(workspaceId, auditEntry(actorId, before, after));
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
    return unitOfWork.run(async repos => {
        const before = await repos.holidays.lock(workspaceId, id);
        if (!before) throw holidayNotFound();
        const changes = await decide(before, repos.holidays);
        return changes ? updateHoliday(repos, workspaceId, actorId, before, changes) : before;
    });
}
