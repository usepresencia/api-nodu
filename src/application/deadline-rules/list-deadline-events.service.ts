/**
 * Caso de uso de leitura do catálogo de eventos de comportamento.
 *
 * @module list-deadline-events.service
 * @author presencia.com.br
 */
import { DEADLINE_EVENTS } from '@/domain/deadline-rules/deadline-events.js';
import { Injectable } from '@nestjs/common';
/** Lista eventos e unidades aceitas. */
@Injectable()
export class ListDeadlineEventsService {
    execute() {
        return DEADLINE_EVENTS;
    }
}
