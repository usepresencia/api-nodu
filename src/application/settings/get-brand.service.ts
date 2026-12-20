/**
 * Caso de uso: ler a marca da empresa, com o padrão aplicado.
 *
 * @module get-brand.service
 * @author presencia.com.br
 */
import { settingValue } from '@/application/settings/setting-resource.js';
import {
    type ISettingRepository,
    SETTING_REPOSITORY,
} from '@/domain/repositories/setting.repository.interface.js';
import type { Brand } from '@/domain/settings/brand.js';
import type { SettingContext } from '@/domain/settings/setting-key.js';
import { Inject, Injectable } from '@nestjs/common';

/** Devolve a agência e o contato da empresa. */
@Injectable()
export class GetBrandService {
    constructor(@Inject(SETTING_REPOSITORY) private readonly settings: ISettingRepository) {}

    /** Marca gravada, ou a do nome da empresa quando nunca gravada ou restaurada ao padrão. */
    async execute(workspaceId: string, ctx: SettingContext): Promise<Brand> {
        return settingValue(await this.settings.find(workspaceId, 'brand'), 'brand', ctx);
    }
}
