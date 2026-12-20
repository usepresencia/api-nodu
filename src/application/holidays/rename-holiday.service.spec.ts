/**
 * Testes da troca de nome de feriado da empresa.
 *
 * @module rename-holiday.service.spec
 * @author presencia.com.br
 */
import { RenameHolidayService } from '@/application/holidays/rename-holiday.service.js';
import { holidayRow, holidayUnitOfWork } from '@test/support/holiday-fixtures.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';

function setup() {
    const { holidays, unitOfWork } = holidayUnitOfWork();
    return { holidays, unitOfWork, rename: new RenameHolidayService(unitOfWork) };
}

describe('RenameHolidayService', () => {
    it('grava só o nome, mantém o arquivamento e audita a mudança', async () => {
        const { holidays, unitOfWork, rename } = setup();
        await holidays.insert(WS, holidayRow('h1', new Date(0)));
        const update = vi.spyOn(holidays, 'update');
        expect(await rename.execute(WS, 'owner-1', 'h1', 'Recesso')).toMatchObject({
            name: 'Recesso',
            archivedAt: new Date(0),
        });
        expect(update).toHaveBeenCalledWith(WS, 'h1', { name: 'Recesso' });
        expect(unitOfWork.audit.entries.map(e => e.action)).toEqual(['update']);
    });

    it('o mesmo nome não grava nem audita', async () => {
        const { holidays, unitOfWork, rename } = setup();
        await holidays.insert(WS, holidayRow('h1', null));
        await rename.execute(WS, 'owner-1', 'h1', 'Véspera');
        expect(unitOfWork.audit.entries).toHaveLength(0);
    });

    it('id de outra empresa: NOT_FOUND', async () => {
        const { holidays, rename } = setup();
        await holidays.insert(WS, holidayRow('h1', null));
        await expect(rename.execute(OTHER_WS, 'owner-1', 'h1', 'Novo nome')).rejects.toMatchObject({
            code: 'NOT_FOUND',
        });
    });
});
