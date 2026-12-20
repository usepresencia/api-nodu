/**
 * Módulo do registro de acessos e da leitura do registro do sistema.
 *
 * @module audit.module
 * @author presencia.com.br
 */
import { ListAccessesService } from '@/application/audit/list-accesses.service.js';
import { ListChangesService } from '@/application/audit/list-changes.service.js';
import { RecordLoginService } from '@/application/audit/record-login.service.js';
import { AccessesController } from '@/presentation/audit/accesses.controller.js';
import { AuditController } from '@/presentation/audit/audit.controller.js';
import { Module } from '@nestjs/common';

/** Registra os controllers e casos de uso do registro do sistema. */
@Module({
    controllers: [AuditController, AccessesController],
    providers: [RecordLoginService, ListChangesService, ListAccessesService],
})
export class AuditModule {}
