/**
 * Testes do arquivamento de feriado da empresa.
 *
 * @module archive-holiday.service.spec
 * @author presencia.com.br
 */
import { ArchiveHolidayService } from '@/application/holidays/archive-holiday.service.js';
import { holidayRow, holidayUnitOfWork } from '@test/support/holiday-fixtures.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-17T12:00:00.000Z');

function setup() {
    const { holidays, unitOfWork } = holidayUnitOfWork();
    return {
        holidays,
        unitOfWork,
        archive: new ArchiveHolidayService(unitOfWork, { now: () => now }),
    };
}

describe('ArchiveHolidayService', () => {
    it('grava só o arquivamento e audita a mudança', async () => {
        const { holidays, unitOfWork, archive } = setup();
        await holidays.insert(WS, holidayRow('h1', null));
        const update = vi.spyOn(holidays, 'update');
        expect(await archive.execute(WS, 'owner-1', 'h1')).toMatchObject({ archivedAt: now });
        expect(update).toHaveBeenCalledWith(WS, 'h1', { archivedAt: now });
        expect(unitOfWork.audit.entries).toEqual([
            expect.objectContaining({
                action: 'update',
                before: expect.objectContaining({ archivedAt: null }) as object,
                after: expect.objectContaining({ archivedAt: now.toISOString() }) as object,
            }),
        ]);
    });

    it('arquivar de novo não grava nem audita', async () => {
        const { holidays, unitOfWork, archive } = setup();
        await holidays.insert(WS, holidayRow('h1', new Date(0)));
        expect(await archive.execute(WS, 'owner-1', 'h1')).toMatchObject({
            archivedAt: new Date(0),
        });
        expect(unitOfWork.audit.entries).toHaveLength(0);
    });

    it('id de outra empresa: NOT_FOUND', async () => {
        const { holidays, archive } = setup();
        await holidays.insert(WS, holidayRow('h1', null));
        await expect(archive.execute(OTHER_WS, 'owner-1', 'h1')).rejects.toMatchObject({
            code: 'NOT_FOUND',
        });
    });
});
