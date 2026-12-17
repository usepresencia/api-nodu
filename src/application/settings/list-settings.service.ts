/**
 * Caso de uso: ler todas as configurações da empresa, já com o padrão aplicado.
 *
 * @module list-settings.service
 * @author presencia.com.br
 */
import { readSetting, type SettingReading } from '@/application/settings/setting-resource.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import {
    SETTING_KEYS,
    type SettingContext,
    type SettingKey,
} from '@/domain/settings/setting-key.js';
import { Inject, Injectable } from '@nestjs/common';

/** Valor, versão e `isDefault` de cada chave; chave nunca gravada vem com o padrão e a versão 0. */
export type SettingsView = { [K in SettingKey]: SettingReading<K> };

/** Lista as chaves de configuração da empresa. */
@Injectable()
export class ListSettingsService {
    constructor(@Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork) {}

    /** Todas as chaves registradas, lidas na mesma transação. */
    execute(workspaceId: string, ctx: SettingContext): Promise<SettingsView> {
        return this.unitOfWork.run(async repos => {
            const states = await Promise.all(
                SETTING_KEYS.map(
                    async key => [key, await readSetting(repos, workspaceId, key, ctx)] as const,
                ),
            );
            return Object.fromEntries(states) as SettingsView;
        });
    }
}
