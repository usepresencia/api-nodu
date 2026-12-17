/**
 * Caso de uso: gravar uma chave de configuração da empresa.
 *
 * @module update-setting.service
 * @author presencia.com.br
 */
import {
    readSetting,
    SETTING_RESOURCE,
    type SettingState,
} from '@/application/settings/setting-resource.js';
import { commitVersionedChange } from '@/application/versions/commit-versioned-change.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { assertStableCodes, parseChecklist } from '@/domain/settings/publication-checklist.js';
import {
    type SettingContext,
    type SettingKey,
    SETTINGS,
    type SettingValues,
} from '@/domain/settings/setting-key.js';
import { settingInvalid } from '@/domain/settings/settings.errors.js';
import { subjectWriteForbidden, versionConflict } from '@/domain/versions/version.errors.js';
import { Inject, Injectable } from '@nestjs/common';

/** Valida o valor pelo registro da chave. */
function validate<K extends SettingKey>(key: K, value: unknown): SettingValues[K] {
    const result = SETTINGS[key].schema.safeParse(value);
    if (!result.success) throw settingInvalid(result.error.issues[0]?.message ?? '');
    return result.data;
}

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
     * @throws DomainError `FORBIDDEN` se o papel não grava a chave; `SETTING_INVALID` se o valor
     *   não vale ou o checklist troca o código de um item; `CONFLICT` se `expectedVersion` não é a atual
     */
    async execute<K extends SettingKey>(
        workspaceId: string,
        actor: Profile,
        key: K,
        value: unknown,
        expectedVersion: number,
        ctx: SettingContext,
    ): Promise<SettingState<K>> {
        if (!SETTINGS[key].writers.some(role => actor.roles.includes(role))) {
            throw subjectWriteForbidden();
        }
        const parsed =
            key === 'publication_checklist'
                ? await this.checklist(workspaceId, value, expectedVersion, ctx)
                : validate(key, value);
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
        return { value: parsed as SettingValues[K], version };
    }

    /** Lê o texto do checklist e confere que nenhum item atual trocou de código. */
    private async checklist(
        workspaceId: string,
        text: unknown,
        expectedVersion: number,
        ctx: SettingContext,
    ): Promise<SettingValues['publication_checklist']> {
        if (typeof text !== 'string') {
            throw settingInvalid('Envie o checklist como texto, um item por linha.');
        }
        const items = parseChecklist(text);
        const current = await this.unitOfWork.run(repos =>
            readSetting(repos, workspaceId, 'publication_checklist', ctx),
        );
        if (current.version !== expectedVersion) throw versionConflict();
        assertStableCodes(current.value, items);
        return items;
    }
}
