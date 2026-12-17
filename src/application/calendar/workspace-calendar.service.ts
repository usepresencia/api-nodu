/**
 * Calendário útil da empresa: nacionais, feriados cadastrados e expediente.
 *
 * @module workspace-calendar.service
 * @author presencia.com.br
 */
import { settingValue } from '@/application/settings/setting-resource.js';
import { BusinessCalendar } from '@/domain/calendar/business-calendar.js';
import { nationalHolidays } from '@/domain/calendar/national-holidays.js';
import { toSaoPaulo } from '@/domain/calendar/sao-paulo-time.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import {
    HOLIDAY_REPOSITORY,
    type IHolidayRepository,
} from '@/domain/repositories/holiday.repository.interface.js';
import {
    type ISettingRepository,
    SETTING_REPOSITORY,
} from '@/domain/repositories/setting.repository.interface.js';
import { Inject, Injectable } from '@nestjs/common';

const NO_WORKSPACE_NAME = { workspaceName: '' };

/** Anos à frente cobertos: o maior prazo (999 dias úteis) passa de 4 anos com muitos feriados. */
const YEARS_AHEAD = 5;

/** Monta o `BusinessCalendar` da empresa do ano anterior até cinco anos à frente. */
@Injectable()
export class WorkspaceCalendarService {
    constructor(
        @Inject(HOLIDAY_REPOSITORY) private readonly holidays: IHolidayRepository,
        @Inject(SETTING_REPOSITORY) private readonly settings: ISettingRepository,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    /** Calendário com os feriados nacionais e os ativos da empresa e o `business_hours` dela. */
    async forWorkspace(workspaceId: string): Promise<BusinessCalendar> {
        const year = Number(toSaoPaulo(this.clock.now()).date.slice(0, 4));
        const [own, row] = await Promise.all([
            this.holidays.list(workspaceId, {
                from: `${year - 1}-01-01`,
                to: `${year + YEARS_AHEAD}-12-31`,
                archived: false,
            }),
            this.settings.find(workspaceId, 'business_hours'),
        ]);
        const years = Array.from({ length: YEARS_AHEAD + 2 }, (_, i) => year - 1 + i);
        const national = years.flatMap(nationalHolidays);
        return new BusinessCalendar(
            [...national, ...own].map(holiday => holiday.date),
            settingValue(row, 'business_hours', NO_WORKSPACE_NAME),
        );
    }
}
