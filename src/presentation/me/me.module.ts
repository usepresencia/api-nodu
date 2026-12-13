/**
 * Módulo das rotas do próprio perfil.
 *
 * @module me.module
 * @author presencia.com.br
 */
import { RenameOwnProfileService } from '@/application/profiles/rename-own-profile.service.js';
import { MeController } from '@/presentation/me/me.controller.js';
import { Module } from '@nestjs/common';

/** Registra o `MeController` e o caso de uso de renomear. */
@Module({ controllers: [MeController], providers: [RenameOwnProfileService] })
export class MeModule {}
