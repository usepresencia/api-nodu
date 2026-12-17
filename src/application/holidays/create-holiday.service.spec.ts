/**
 * Testes da inclusão de feriado da empresa.
 *
 * @module create-holiday.service.spec
 * @author presencia.com.br
 */
import { ArchiveHolidayService } from '@/application/holidays/archive-holiday.service.js';
import { CreateHolidayService } from '@/application/holidays/create-holiday.service.js';
import { RenameHolidayService } from '@/application/holidays/rename-holiday.service.js';
import { UnarchiveHolidayService } from '@/application/holidays/unarchive-holiday.service.js';
import { InMemoryHolidayRepository } from '@test/support/in-memory-holiday.repository.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';

const clock = { now: () => new Date('2026-12-17T12:00:00.000Z') };

function setup() {
    const unitOfWork = new InMemoryUnitOfWork(
        new InMemoryProfileRepository(),
        undefined,
        undefined,
        { holidays: new InMemoryHolidayRepository() },
    );
    return {
        unitOfWork,
        create: new CreateHolidayService(unitOfWork, clock),
        archive: new ArchiveHolidayService(unitOfWork, clock),
        unarchive: new UnarchiveHolidayService(unitOfWork),
        rename: new RenameHolidayService(unitOfWork),
    };
}

describe('CreateHolidayService', () => {
    it('inclui o feriado e audita como insert', async () => {
        const { create, unitOfWork } = setup();
        const holiday = await create.execute(WS, 'owner-1', {
            date: '2026-12-24',
            name: 'Véspera',
        });
        expect(holiday).toMatchObject({ date: '2026-12-24', name: 'Véspera', archivedAt: null });
        expect(unitOfWork.audit.entries).toEqual([
            expect.objectContaining({ entity: 'holiday', entityId: holiday.id, action: 'insert' }),
        ]);
    });

    it('data de feriado nacional: CONFLICT sem gravar', async () => {
        const { create, unitOfWork } = setup();
        await expect(
            create.execute(WS, 'owner-1', { date: '2026-12-25', name: 'Natal da empresa' }),
        ).rejects.toMatchObject({ code: 'CONFLICT', message: 'Esta data já é feriado nacional.' });
        expect(unitOfWork.audit.entries).toHaveLength(0);
    });

    it('data com feriado ativo: CONFLICT', async () => {
        const { create } = setup();
        await create.execute(WS, 'owner-1', { date: '2026-12-24', name: 'Véspera' });
        await expect(
            create.execute(WS, 'owner-1', { date: '2026-12-24', name: 'Outro nome' }),
        ).rejects.toMatchObject({ code: 'CONFLICT', message: 'Já existe um feriado nesta data.' });
    });

    it('data com feriado arquivado: desarquiva com o nome novo, mesmo id, auditado como update', async () => {
        const { create, archive, unitOfWork } = setup();
        const first = await create.execute(WS, 'owner-1', { date: '2026-12-24', name: 'Véspera' });
        await archive.execute(WS, 'owner-1', first.id);
        const again = await create.execute(WS, 'owner-1', { date: '2026-12-24', name: 'Recesso' });
        expect(again).toMatchObject({ id: first.id, name: 'Recesso', archivedAt: null });
        expect(unitOfWork.audit.entries.map(e => e.action)).toEqual(['insert', 'update', 'update']);
    });

    it('desarquivar com outro feriado ativo na data: CONFLICT', async () => {
        const holidays = new InMemoryHolidayRepository();
        const unitOfWork = new InMemoryUnitOfWork(
            new InMemoryProfileRepository(),
            undefined,
            undefined,
            { holidays },
        );
        const row = (id: string, archivedAt: Date | null) => ({
            id,
            date: '2026-12-24',
            name: 'Véspera',
            archivedAt,
            createdAt: new Date(0),
        });
        await holidays.insert(WS, row('old', new Date(0)));
        await holidays.insert(WS, row('new', null));
        await expect(
            new UnarchiveHolidayService(unitOfWork).execute(WS, 'owner-1', 'old'),
        ).rejects.toMatchObject({ code: 'CONFLICT', message: 'Já existe um feriado nesta data.' });
    });

    it('id de outra empresa: NOT_FOUND em renomear, arquivar e desarquivar', async () => {
        const { create, archive, unarchive, rename } = setup();
        const first = await create.execute(WS, 'owner-1', { date: '2026-12-24', name: 'Véspera' });
        await expect(
            rename.execute(OTHER_WS, 'owner-1', first.id, 'Novo nome'),
        ).rejects.toMatchObject({
            code: 'NOT_FOUND',
        });
        await expect(archive.execute(OTHER_WS, 'owner-1', first.id)).rejects.toMatchObject({
            code: 'NOT_FOUND',
        });
        await expect(unarchive.execute(OTHER_WS, 'owner-1', first.id)).rejects.toMatchObject({
            code: 'NOT_FOUND',
        });
    });
});
