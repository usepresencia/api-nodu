/**
 * Grava a mudança de um feriado da empresa com a auditoria.
 *
 * @module commit-holiday-change
 * @author presencia.com.br
 */
import { auditOf } from '@/domain/audit/audit-entry.js';
import type { CompanyHoliday } from '@/domain/holidays/company-holiday.js';
import type { IUnitOfWork } from '@/domain/repositories/unit-of-work.interface.js';

const snapshot = ({ date, name, archivedAt }: CompanyHoliday) => ({ date, name, archivedAt });

/** Grava o feriado (`insert` ou `save`) e a auditoria da empresa numa só transação; `before` nulo é inclusão. */
export async function commitHolidayChange(
    unitOfWork: IUnitOfWork,
    workspaceId: string,
    actorId: string,
    before: CompanyHoliday | null,
    after: CompanyHoliday,
): Promise<void> {
    const entry = auditOf({
        actorId,
        origin: 'user',
        entity: 'holiday',
        entityId: after.id,
        before: before && snapshot(before),
        after: snapshot(after),
    });
    await unitOfWork.run(async ({ holidays, audit }) => {
        await (before ? holidays.save(workspaceId, after) : holidays.insert(workspaceId, after));
        await audit.append(workspaceId, entry);
    });
}
