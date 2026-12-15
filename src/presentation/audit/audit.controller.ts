/**
 * Leitura do registro do sistema (RF-023).
 *
 * @module audit.controller
 * @author presencia.com.br
 */
import { ListAccessesService } from '@/application/audit/list-accesses.service.js';
import { ListChangesService } from '@/application/audit/list-changes.service.js';
import {
    type AccessResponse,
    type ChangeResponse,
    toAccessResponse,
    toChangeResponse,
} from '@/presentation/audit/audit.mapper.js';
import { RequireRoles } from '@/presentation/auth/require-roles.decorator.js';
import { Controller, Get } from '@nestjs/common';

/** `/audit`: alterações (só proprietário) e acessos (proprietário e strategy). */
@Controller('audit')
export class AuditController {
    constructor(
        private readonly listChanges: ListChangesService,
        private readonly listAccesses: ListAccessesService,
    ) {}

    @Get('changes')
    @RequireRoles('owner')
    async changes(): Promise<ChangeResponse[]> {
        return (await this.listChanges.execute()).map(toChangeResponse);
    }

    @Get('accesses')
    @RequireRoles('owner', 'strategy')
    async accesses(): Promise<AccessResponse[]> {
        return (await this.listAccesses.execute()).map(toAccessResponse);
    }
}
