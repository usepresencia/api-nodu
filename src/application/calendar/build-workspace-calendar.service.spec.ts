/**
 * Testes do calendário útil da empresa.
 *
 * @module build-workspace-calendar.service.spec
 * @author presencia.com.br
 */
import { BuildWorkspaceCalendarService } from '@/application/calendar/build-workspace-calendar.service.js';
import { fromSaoPaulo } from '@/domain/calendar/sao-paulo-time.js';
import { InMemoryHolidayRepository } from '@test/support/in-memory-holiday.repository.js';
import { InMemorySettingRepository } from '@test/support/in-memory-setting.repository.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';

const clock = { now: () => new Date('2026-12-17T12:00:00.000Z') };
const at = (date: string, hour: number) => fromSaoPaulo({ date, minutes: hour * 60 });

function setup() {
    const holidays = new InMemoryHolidayRepository();
    const settings = new InMemorySettingRepository();
    return {
        holidays,
        settings,
        service: new BuildWorkspaceCalendarService(holidays, settings, clock),
    };
}

const holiday = (id: string, date: string, archivedAt: Date | null = null) => ({
    id,
    date,
    name: 'Municipal',
    archivedAt,
    createdAt: new Date(0),
});

describe('BuildWorkspaceCalendarService', () => {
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
        const calendar = await service.execute(WS);
        expect(calendar.isBusinessDay('2026-12-24')).toBe(false);
        expect(calendar.addBusinessHours(at('2026-12-23', 16), 2)).toEqual(at('2026-12-28', 10));
    });

    it('sem expediente gravado usa o padrão 08:00 a 18:00 e inclui os nacionais do ano anterior a cinco anos à frente', async () => {
        const { service } = setup();
        const calendar = await service.execute(WS);
        expect(calendar.addBusinessHours(at('2026-12-23', 16), 3)).toEqual(at('2026-12-24', 9));
        expect(calendar.isBusinessDay('2025-12-25')).toBe(false);
        expect(calendar.isBusinessDay('2027-11-15')).toBe(false);
        expect(calendar.isBusinessDay('2031-11-20')).toBe(false);
        expect(calendar.isBusinessDay('2024-12-25')).toBe(true);
        expect(calendar.isBusinessDay('2032-04-21')).toBe(true);
    });

    it('o maior prazo em dias úteis criado em dezembro anda um dia com um feriado da empresa no ano+2', async () => {
        const start = at('2026-12-17', 9);
        const without = setup();
        const withHoliday = setup();
        await withHoliday.holidays.insert(WS, holiday('h1', '2028-06-14'));
        const plainCalendar = await without.service.execute(WS);
        const plain = plainCalendar.addBusinessDays(start, 999);
        const due = (await withHoliday.service.execute(WS)).addBusinessDays(start, 999);
        expect(due).not.toEqual(plain);
        expect(due).toEqual(plainCalendar.addBusinessDays(plain, 1));
    });

    it('na virada do ano em São Paulo usa o ano local, não o de UTC', async () => {
        const holidays = new InMemoryHolidayRepository();
        const newYearUtc = { now: () => new Date('2027-01-01T02:30:00.000Z') };
        const service = new BuildWorkspaceCalendarService(
            holidays,
            new InMemorySettingRepository(),
            newYearUtc,
        );
        await holidays.insert(WS, holiday('h1', '2025-12-26'));
        const calendar = await service.execute(WS);
        expect(calendar.isBusinessDay('2025-12-25')).toBe(false);
        expect(calendar.isBusinessDay('2025-12-26')).toBe(false);
    });

    it('ignora feriados arquivados e os de outra empresa', async () => {
        const { holidays, service } = setup();
        await holidays.insert(WS, holiday('h1', '2026-12-24', new Date(0)));
        await holidays.insert(OTHER_WS, holiday('h2', '2026-12-23'));
        const calendar = await service.execute(WS);
        expect(calendar.isBusinessDay('2026-12-24')).toBe(true);
        expect(calendar.isBusinessDay('2026-12-23')).toBe(true);
    });
});
