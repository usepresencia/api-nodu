/**
 * Módulo das configurações da empresa.
 *
 * @module settings.module
 * @author presencia.com.br
 */
import { ListSettingsService } from '@/application/settings/list-settings.service.js';
import { UpdateSettingService } from '@/application/settings/update-setting.service.js';
import { SettingsController } from '@/presentation/settings/settings.controller.js';
import { Module } from '@nestjs/common';

/** Registra o `SettingsController` e os casos de uso de leitura e gravação das chaves. */
@Module({
    controllers: [SettingsController],
    providers: [ListSettingsService, UpdateSettingService],
})
export class SettingsModule {}
