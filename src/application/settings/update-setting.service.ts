/**
 * Caso de uso: gravar uma chave de configuração da empresa.
 *
 * @module update-setting.service
 * @author presencia.com.br
 */
import {
    SETTING_RESOURCE,
    type SettingState,
    validateSetting,
} from '@/application/settings/setting-resource.js';
import { commitVersionedChange } from '@/application/versions/commit-versioned-change.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { type SettingKey } from '@/domain/settings/setting-key.js';
import { SETTINGS } from '@/domain/settings/setting-registry.js';

import { Inject, Injectable } from '@nestjs/common';

/** Grava uma chave com versão nova e auditoria. */
@Injectable()
export class UpdateSettingService {
    constructor(
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    /**
     * Grava `value` (no checklist, o texto "código | nome", um item por linha) e devolve o valor
     * gravado com a versão nova.
     *
     * @throws DomainError `VALUE_INVALID` se o valor
     *   não vale ou o checklist troca o código de um item; `CONFLICT` se `expectedVersion` não é a atual
     */
    async execute<K extends SettingKey>(
        workspaceId: string,
        actor: Profile,
        key: K,
        value: unknown,
        expectedVersion: number,
    ): Promise<SettingState<K>> {
        const parsed = SETTINGS[key].parseInput?.(value) ?? validateSetting(key, value);
        const version = await commitVersionedChange(
            { unitOfWork: this.unitOfWork, clock: this.clock },
            {
                workspaceId,
                actorId: actor.id,
                subject: { kind: 'config', key },
                expectedVersion,
                value: parsed,
                restoredFrom: null,
                resource: SETTING_RESOURCE,
            },
        );
        return { value: parsed, version };
    }
}
