/**
 * Módulo do calendário de negócio compartilhado.
 *
 * @module calendar.module
 * @author presencia.com.br
 */
import { BuildWorkspaceCalendarService } from '@/application/calendar/build-workspace-calendar.service.js';
import { Module } from '@nestjs/common';
/** Disponibiliza o calendário da empresa. */
@Module({ providers: [BuildWorkspaceCalendarService], exports: [BuildWorkspaceCalendarService] })
export class CalendarModule {}
