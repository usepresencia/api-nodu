/**
 * Testes do calendário útil da empresa.
 *
 * @module workspace-calendar.service.spec
 * @author presencia.com.br
 */
import { WorkspaceCalendarService } from '@/application/calendar/workspace-calendar.service.js';
import { fromSaoPaulo } from '@/domain/calendar/sao-paulo-time.js';
import { InMemoryHolidayRepository } from '@test/support/in-memory-holiday.repository.js';
import { InMemorySettingRepository } from '@test/support/in-memory-setting.repository.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';

const clock = { now: () => new Date('2026-12-17T12:00:00.000Z') };
const at = (date: string, hour: number) => fromSaoPaulo({ date, minutes: hour * 60 });

function setup() {
    const holidays = new InMemoryHolidayRepository();
    const settings = new InMemorySettingRepository();
    return { holidays, settings, service: new WorkspaceCalendarService(holidays, settings, clock) };
}

const holiday = (id: string, date: string, archivedAt: Date | null = null) => ({
    id,
    date,
    name: 'Municipal',
    archivedAt,
    createdAt: new Date(0),
});

describe('WorkspaceCalendarService', () => {
    it('feriado municipal e expediente 09:00 a 17:00: 2 horas úteis depois de quarta 16h caem na segunda 10h', async () => {
        const { holidays, settings, service } = setup();
        await holidays.insert(WS, holiday('h1', '2026-12-24'));
        await settings.upsert(WS, {
            key: 'business_hours',
            value: { start: '09:00', end: '17:00' },
            version: 1,
            updatedAt: new Date(0),
            updatedBy: 'owner-1',
        });
        const calendar = await service.forWorkspace(WS);
        expect(calendar.isBusinessDay('2026-12-24')).toBe(false);
        expect(calendar.addBusinessHours(at('2026-12-23', 16), 2)).toEqual(at('2026-12-28', 10));
    });

    it('sem expediente gravado usa o padrão 08:00 a 18:00 e inclui os nacionais do ano anterior a cinco anos à frente', async () => {
        const { service } = setup();
        const calendar = await service.forWorkspace(WS);
        expect(calendar.addBusinessHours(at('2026-12-23', 16), 3)).toEqual(at('2026-12-24', 9));
        expect(calendar.isBusinessDay('2025-12-25')).toBe(false);
        expect(calendar.isBusinessDay('2027-11-15')).toBe(false);
        expect(calendar.isBusinessDay('2031-11-20')).toBe(false);
        expect(calendar.isBusinessDay('2024-12-25')).toBe(true);
        expect(calendar.isBusinessDay('2032-04-21')).toBe(true);
    });

    it('o maior prazo em dias úteis criado em dezembro ainda pula os feriados do ano em que vence', async () => {
        const { holidays, service } = setup();
        await holidays.insert(WS, holiday('h1', '2030-11-25'));
        const calendar = await service.forWorkspace(WS);
        const due = calendar.addBusinessDays(at('2026-12-17', 9), 999);
        expect(due.getTime()).toBeGreaterThan(at('2030-11-25', 9).getTime());
        expect(calendar.isBusinessDay('2030-11-25')).toBe(false);
    });

    it('na virada do ano em São Paulo usa o ano local, não o de UTC', async () => {
        const holidays = new InMemoryHolidayRepository();
        const newYearUtc = { now: () => new Date('2027-01-01T02:30:00.000Z') };
        const service = new WorkspaceCalendarService(
            holidays,
            new InMemorySettingRepository(),
            newYearUtc,
        );
        await holidays.insert(WS, holiday('h1', '2025-12-26'));
        const calendar = await service.forWorkspace(WS);
        expect(calendar.isBusinessDay('2025-12-25')).toBe(false);
        expect(calendar.isBusinessDay('2025-12-26')).toBe(false);
    });

    it('ignora feriados arquivados e os de outra empresa', async () => {
        const { holidays, service } = setup();
        await holidays.insert(WS, holiday('h1', '2026-12-24', new Date(0)));
        await holidays.insert(OTHER_WS, holiday('h2', '2026-12-23'));
        const calendar = await service.forWorkspace(WS);
        expect(calendar.isBusinessDay('2026-12-24')).toBe(true);
        expect(calendar.isBusinessDay('2026-12-23')).toBe(true);
    });
});
