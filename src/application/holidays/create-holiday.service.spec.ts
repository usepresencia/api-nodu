/**
 * Testes da inclusão de feriado da empresa.
 *
 * @module create-holiday.service.spec
 * @author presencia.com.br
 */
import { ArchiveHolidayService } from '@/application/holidays/archive-holiday.service.js';
import { CreateHolidayService } from '@/application/holidays/create-holiday.service.js';
import { InMemoryHolidayRepository } from '@test/support/in-memory-holiday.repository.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';
import { WS } from '@test/support/workspaces.js';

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
});
