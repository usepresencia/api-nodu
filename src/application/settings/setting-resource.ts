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
import {
    type SettingContext,
    type SettingKey,
    SETTINGS,
    type SettingValues,
} from '@/domain/settings/setting-key.js';

/** Valor de uma chave e a versão em que está. */
export type SettingState<K extends SettingKey = SettingKey> = {
    value: SettingValues[K];
    version: number;
};

/** Valor gravado da chave; sem linha ou com valor nulo, o padrão calculado. */
export function settingValue<K extends SettingKey>(
    row: SettingRow | null,
    key: K,
    ctx: SettingContext,
): SettingValues[K] {
    return row?.value == null ? SETTINGS[key].defaultValue(ctx) : (row.value as SettingValues[K]);
}

/** Valor da chave na empresa, com o padrão aplicado, e a última versão do histórico. */
export async function readSetting<K extends SettingKey>(
    repos: Pick<TransactionalRepositories, 'settings' | 'versions'>,
    workspaceId: string,
    key: K,
    ctx: SettingContext,
): Promise<SettingState<K>> {
    const [row, version] = await Promise.all([
        repos.settings.find(workspaceId, key),
        repos.versions.latest(workspaceId, subjectKey({ kind: 'config', key })),
    ]);
    return { value: settingValue(row, key, ctx), version };
}

/** Recurso das chaves de `config`: toda chave registrada existe; valor nulo segue o padrão. */
export const SETTING_RESOURCE: VersionedResource<{ kind: 'config'; key: SettingKey }> = {
    writers: subject => SETTINGS[subject.key].writers,

    async current(repos, workspaceId, subject) {
        const [row, version] = await Promise.all([
            repos.settings.find(workspaceId, subject.key),
            repos.versions.latest(workspaceId, subjectKey(subject)),
        ]);
        return { version, value: row?.value ?? null };
    },

    defaultValue: (_repos, _workspaceId, subject, ctx) =>
        Promise.resolve(SETTINGS[subject.key].defaultValue(ctx)),

    async write(repos, workspaceId, subject, value, actorId, version, now) {
        const before = await repos.settings.find(workspaceId, subject.key);
        const id = await repos.settings.upsert(workspaceId, {
            key: subject.key,
            value,
            version,
            updatedAt: now,
            updatedBy: actorId,
        });
        return auditOf({
            actorId,
            origin: 'user',
            entity: 'config',
            entityId: id,
            before: before && { key: subject.key, value: before.value },
            after: { key: subject.key, value },
        });
    },
};
