/**
 * Testes do desarquivamento de feriado da empresa.
 *
 * @module unarchive-holiday.service.spec
 * @author presencia.com.br
 */
import { UnarchiveHolidayService } from '@/application/holidays/unarchive-holiday.service.js';
import { holidayRow, holidayUnitOfWork } from '@test/support/holiday-fixtures.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';

function setup() {
    const { holidays, unitOfWork } = holidayUnitOfWork();
    return { holidays, unitOfWork, unarchive: new UnarchiveHolidayService(unitOfWork) };
}

describe('UnarchiveHolidayService', () => {
    it('grava só o arquivamento nulo e audita a mudança', async () => {
        const { holidays, unitOfWork, unarchive } = setup();
        await holidays.insert(WS, holidayRow('h1', new Date(0)));
        const update = vi.spyOn(holidays, 'update');
        expect(await unarchive.execute(WS, 'owner-1', 'h1')).toMatchObject({ archivedAt: null });
        expect(update).toHaveBeenCalledWith(WS, 'h1', { archivedAt: null });
        expect(unitOfWork.audit.entries.map(e => e.action)).toEqual(['update']);
    });

    it('desarquivar um ativo não grava nem audita', async () => {
        const { holidays, unitOfWork, unarchive } = setup();
        await holidays.insert(WS, holidayRow('h1', null));
        await unarchive.execute(WS, 'owner-1', 'h1');
        expect(unitOfWork.audit.entries).toHaveLength(0);
    });

    it('outro feriado ativo na data: CONFLICT', async () => {
        const { holidays, unarchive } = setup();
        await holidays.insert(WS, holidayRow('old', new Date(0)));
        await holidays.insert(WS, holidayRow('new', null));
        await expect(unarchive.execute(WS, 'owner-1', 'old')).rejects.toMatchObject({
            code: 'CONFLICT',
            message: 'Já existe um feriado nesta data.',
        });
    });

    it('id de outra empresa: NOT_FOUND', async () => {
        const { holidays, unarchive } = setup();
        await holidays.insert(WS, holidayRow('h1', new Date(0)));
        await expect(unarchive.execute(OTHER_WS, 'owner-1', 'h1')).rejects.toMatchObject({
            code: 'NOT_FOUND',
        });
    });
});
