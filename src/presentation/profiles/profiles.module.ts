/**
 * Módulo das rotas de perfis.
 *
 * @module profiles.module
 * @author presencia.com.br
 */
import { ListProfileNamesService } from '@/application/profiles/list-profile-names.service.js';
import { ProfileNamesController } from '@/presentation/profiles/profile-names.controller.js';
import { Module } from '@nestjs/common';

/** Registra o `ProfileNamesController`. */
@Module({ controllers: [ProfileNamesController], providers: [ListProfileNamesService] })
export class ProfilesModule {}
