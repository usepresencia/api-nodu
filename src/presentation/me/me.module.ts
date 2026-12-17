/**
 * Módulo das rotas do próprio perfil.
 *
 * @module me.module
 * @author presencia.com.br
 */
import { RenameOwnProfileService } from '@/application/profiles/rename-own-profile.service.js';
import { GetBrandService } from '@/application/settings/get-brand.service.js';
import { MeController } from '@/presentation/me/me.controller.js';
import { Module } from '@nestjs/common';

/** Registra o `MeController` e os casos de uso de renomear e de ler a marca. */
@Module({ controllers: [MeController], providers: [RenameOwnProfileService, GetBrandService] })
export class MeModule {}
