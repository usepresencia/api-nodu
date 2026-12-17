/**
 * Leitura de uma chave de configuração com o padrão aplicado e o recurso versionado que a grava.
 *
 * @module setting-resource
 * @author presencia.com.br
 */
import { subjectKey, type VersionedResource } from '@/application/versions/versioned-subject.js';
import { auditOf } from '@/domain/audit/audit-entry.js';
import type { SettingRow } from '@/domain/repositories/setting.repository.interface.js';
import type { TransactionalRepositories } from '@/domain/repositories/unit-of-work.interface.js';
import { assertStableCodes, type ChecklistItem } from '@/domain/settings/publication-checklist.js';
import {
    defaultChecklist,
    type SettingContext,
    type SettingKey,
    SETTINGS,
    type SettingValues,
} from '@/domain/settings/setting-key.js';
import { settingInvalid } from '@/domain/settings/settings.errors.js';

/** Valor de uma chave e a versão em que está. */
export type SettingState<K extends SettingKey = SettingKey> = {
    value: SettingValues[K];
    version: number;
};

/** Estado lido da chave; `isDefault` diz se ela segue o padrão (nada gravado ou valor nulo). */
export type SettingReading<K extends SettingKey = SettingKey> = SettingState<K> & {
    isDefault: boolean;
};

/**
 * Valida o valor pelo registro da chave.
 *
 * @throws DomainError `SETTING_INVALID` com a primeira mensagem do esquema
 */
export function validateSetting<K extends SettingKey>(key: K, value: unknown): SettingValues[K] {
    const result = SETTINGS[key].schema.safeParse(value);
    if (!result.success) throw settingInvalid(result.error.issues[0]?.message ?? 'Valor inválido.');
    return result.data;
}

/** Valor gravado da chave; sem linha ou com valor nulo, o padrão calculado. */
export function settingValue<K extends SettingKey>(
    row: SettingRow | null,
    key: K,
    ctx: SettingContext,
): SettingValues[K] {
    return row?.value == null ? SETTINGS[key].defaultValue(ctx) : (row.value as SettingValues[K]);
}

/** Valor da chave na empresa, com o padrão aplicado, a última versão do histórico e se segue o padrão. */
export async function readSetting<K extends SettingKey>(
    repos: Pick<TransactionalRepositories, 'settings' | 'versions'>,
    workspaceId: string,
    key: K,
    ctx: SettingContext,
): Promise<SettingReading<K>> {
    const row = await repos.settings.find(workspaceId, key);
    const version = await repos.versions.latest(workspaceId, subjectKey({ kind: 'config', key }));
    return { value: settingValue(row, key, ctx), version, isDefault: row?.value == null };
}

/**
 * Recurso das chaves de `config`: toda chave registrada existe; valor nulo segue o padrão. Toda
 * gravação (inclusive a restauração) valida o valor e, no checklist, que nenhum código mudou.
 */
export const SETTING_RESOURCE: VersionedResource<{ kind: 'config'; key: SettingKey }> = {
    writers: subject => SETTINGS[subject.key].writers,

    async current(repos, workspaceId, subject) {
        const row = await repos.settings.find(workspaceId, subject.key);
        const version = await repos.versions.latest(workspaceId, subjectKey(subject));
        return { version, value: row?.value ?? null };
    },

    defaultValue: (_repos, _workspaceId, subject, ctx) =>
        Promise.resolve(SETTINGS[subject.key].defaultValue(ctx)),

    async write(repos, workspaceId, subject, value, actorId, version, now) {
        const before = await repos.settings.find(workspaceId, subject.key);
        const parsed = value === null ? null : validateSetting(subject.key, value);
        if (subject.key === 'publication_checklist') {
            assertStableCodes(
                (before?.value as ChecklistItem[] | null | undefined) ?? defaultChecklist(),
                (parsed as ChecklistItem[] | null) ?? defaultChecklist(),
            );
        }
        const id = await repos.settings.upsert(workspaceId, {
            key: subject.key,
            value: parsed,
            version,
            updatedAt: now,
            updatedBy: actorId,
        });
        const audit = auditOf({
            actorId,
            origin: 'user',
            entity: 'config',
            entityId: id,
            before: before && { key: subject.key, value: before.value },
            after: { key: subject.key, value: parsed },
        });
        return { audit, value: parsed };
    },
};
