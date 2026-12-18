/**
 * Módulo dos feriados e do calendário útil da empresa.
 *
 * @module holidays.module
 * @author presencia.com.br
 */
import { ArchiveHolidayService } from '@/application/holidays/archive-holiday.service.js';
import { CreateHolidayService } from '@/application/holidays/create-holiday.service.js';
import { ListHolidaysService } from '@/application/holidays/list-holidays.service.js';
import { RenameHolidayService } from '@/application/holidays/rename-holiday.service.js';
import { UnarchiveHolidayService } from '@/application/holidays/unarchive-holiday.service.js';
import { CalendarModule } from '@/presentation/calendar/calendar.module.js';
import { HolidaysController } from '@/presentation/holidays/holidays.controller.js';
import { Module } from '@nestjs/common';

/** Registra o `HolidaysController`, os casos de uso dos feriados e o calendário da empresa. */
@Module({
    imports: [CalendarModule],
    controllers: [HolidaysController],
    providers: [
        ListHolidaysService,
        CreateHolidayService,
        RenameHolidayService,
        ArchiveHolidayService,
        UnarchiveHolidayService,
    ],
})
export class HolidaysModule {}
