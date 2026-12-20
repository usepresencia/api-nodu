/**
 * Caso de uso: renomear um feriado da empresa.
 *
 * @module rename-holiday.service
 * @author presencia.com.br
 */
import { changeHoliday } from '@/application/holidays/commit-holiday-change.js';
import type { CompanyHoliday } from '@/domain/holidays/company-holiday.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { Inject, Injectable } from '@nestjs/common';

/** Troca o nome do feriado e audita. */
@Injectable()
export class RenameHolidayService {
    constructor(@Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork) {}

    /**
     * Grava o nome novo.
     *
     * @throws DomainError `NOT_FOUND` se a empresa não tem o feriado
     */
    execute(
        workspaceId: string,
        actorId: string,
        id: string,
        name: string,
    ): Promise<CompanyHoliday> {
        return changeHoliday(this.unitOfWork, workspaceId, actorId, id, before =>
            Promise.resolve(before.name === name ? null : { name }),
        );
    }
}
