/**
 * Testes do recurso versionado das chaves de configuração.
 *
 * @module setting-resource.spec
 * @author presencia.com.br
 */
import {
    readSetting,
    SETTING_RESOURCE,
    settingValue,
} from '@/application/settings/setting-resource.js';
import type { TransactionalRepositories } from '@/domain/repositories/unit-of-work.interface.js';
import { SETTINGS } from '@/domain/settings/setting-registry.js';

import { InMemorySettingRepository } from '@test/support/in-memory-setting.repository.js';
import { InMemoryVersionRepository } from '@test/support/in-memory-version.repository.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-17T12:00:00.000Z');
const brand = { kind: 'config', key: 'brand' } as const;
const ctx = { workspaceName: 'Agência Aurora' };

function setup() {
    const settings = new InMemorySettingRepository();
    const versions = new InMemoryVersionRepository();
    const repos = { settings, versions } as unknown as TransactionalRepositories;
    return { settings, versions, repos };
}

describe('SETTING_RESOURCE', () => {
    it('chave nunca gravada existe: valor nulo e a última versão', async () => {
        const { repos } = setup();
        expect(await SETTING_RESOURCE.current(repos, WS, brand)).toEqual({
            version: 0,
            value: null,
        });
    });

    it('a versão atual é a última do histórico, mesmo com valor nulo na linha', async () => {
        const { repos, versions } = setup();
        await SETTING_RESOURCE.write(repos, WS, brand, null, 'owner-1', 3, now);
        for (const version of [1, 2, 3]) {
            await versions.append(WS, 'config:brand', {
                version,
                value: null,
                restoredFrom: null,
                createdBy: 'owner-1',
                createdAt: now,
            });
        }
        expect(await SETTING_RESOURCE.current(repos, WS, brand)).toEqual({
            version: 3,
            value: null,
        });
    });

    it('a primeira gravação cria a linha e audita como inserção, com o id da linha', async () => {
        const { repos, settings } = setup();
        const value = { agency: 'Aurora', contact: 'Ana' };
        const { audit: entry } = await SETTING_RESOURCE.write(
            repos,
            WS,
            brand,
            value,
            'owner-1',
            1,
            now,
        );
        expect(await settings.find(WS, 'brand')).toEqual({
            key: 'brand',
            value,
            version: 1,
            updatedAt: now,
            updatedBy: 'owner-1',
        });
        expect(entry).toEqual({
            actorId: 'owner-1',
            origin: 'user',
            entity: 'config',
            entityId: expect.stringMatching(/^[0-9a-f-]{36}$/) as string,
            action: 'insert',
            before: null,
            after: { key: 'brand', value },
        });
    });

    it('grava na linha e na auditoria o valor lido pelo esquema', async () => {
        const { repos, settings } = setup();
        const { audit: entry } = await SETTING_RESOURCE.write(
            repos,
            WS,
            brand,
            { agency: '  Aurora  ', contact: ' Ana ' },
            'owner-1',
            1,
            now,
        );
        const value = { agency: 'Aurora', contact: 'Ana' };
        expect((await settings.find(WS, 'brand'))?.value).toEqual(value);
        expect(entry.after).toEqual({ key: 'brand', value });
    });

    it('gravar nulo mantém a linha com valor nulo e audita a mudança com o mesmo id', async () => {
        const { repos, settings } = setup();
        const value = { agency: 'Aurora', contact: '' };
        const { audit: first } = await SETTING_RESOURCE.write(
            repos,
            WS,
            brand,
            value,
            'owner-1',
            1,
            now,
        );
        const { audit: second } = await SETTING_RESOURCE.write(
            repos,
            WS,
            brand,
            null,
            'owner-1',
            2,
            now,
        );
        expect(await settings.find(WS, 'brand')).toMatchObject({ value: null, version: 2 });
        expect(second).toMatchObject({
            entityId: first.entityId,
            action: 'update',
            before: { key: 'brand', value },
            after: { key: 'brand', value: null },
        });
    });

    it('quem grava vem do registro da chave', () => {
        expect(SETTING_RESOURCE.writers(brand)).toBe(SETTINGS.brand.writers);
        expect(SETTING_RESOURCE.writers({ kind: 'config', key: 'business_hours' })).toBe(
            SETTINGS.business_hours.writers,
        );
    });

    it('o padrão é o do registro, com o nome da empresa', async () => {
        const { repos } = setup();
        expect(await SETTING_RESOURCE.defaultValue(repos, WS, brand, ctx)).toEqual({
            agency: 'Agência Aurora',
            contact: '',
        });
    });
});

describe('readSetting', () => {
    it('sem linha: padrão calculado, versão 0 e marcado como padrão', async () => {
        const { repos } = setup();
        expect(await readSetting(repos, WS, 'business_hours', ctx)).toEqual({
            value: { start: '08:00', end: '18:00' },
            version: 0,
            isDefault: true,
        });
    });

    it('com valor gravado: o valor e a última versão; outra empresa não vê', async () => {
        const { repos, versions } = setup();
        const value = { agency: 'Aurora', contact: '' };
        await SETTING_RESOURCE.write(repos, WS, brand, value, 'owner-1', 1, now);
        await versions.append(WS, 'config:brand', {
            version: 1,
            value,
            restoredFrom: null,
            createdBy: 'owner-1',
            createdAt: now,
        });
        expect(await readSetting(repos, WS, 'brand', ctx)).toEqual({
            value,
            version: 1,
            isDefault: false,
        });
        expect(await readSetting(repos, OTHER_WS, 'brand', ctx)).toEqual({
            value: { agency: 'Agência Aurora', contact: '' },
            version: 0,
            isDefault: true,
        });
    });

    it('valor nulo gravado (padrão restaurado): segue o padrão', async () => {
        const { repos } = setup();
        await SETTING_RESOURCE.write(repos, WS, brand, null, 'owner-1', 2, now);
        expect(await readSetting(repos, WS, 'brand', ctx)).toMatchObject({
            value: { agency: 'Agência Aurora', contact: '' },
            isDefault: true,
        });
    });
});

describe('settingValue', () => {
    it('linha ausente ou com valor nulo segue o padrão', () => {
        const row = {
            key: 'brand',
            value: null,
            version: 2,
            updatedAt: now,
            updatedBy: 'x',
        } as const;
        expect(settingValue(null, 'brand', ctx)).toEqual({ agency: 'Agência Aurora', contact: '' });
        expect(settingValue(row, 'brand', ctx)).toEqual({ agency: 'Agência Aurora', contact: '' });
        expect(settingValue({ ...row, value: { agency: 'X', contact: '' } }, 'brand', ctx)).toEqual(
            { agency: 'X', contact: '' },
        );
    });
});

describe('SETTING_RESOURCE.write', () => {
    it('valor não nulo fora do formato da chave responde VALIDATION_ERROR e nada é gravado', async () => {
        const settings = new InMemorySettingRepository();
        const repos = {
            settings,
            versions: new InMemoryVersionRepository(),
        } as unknown as TransactionalRepositories;
        const brand = { kind: 'config', key: 'brand' } as const;
        await expect(
            SETTING_RESOURCE.write(repos, WS, brand, { agency: 'A' }, 'owner-1', 1, now),
        ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
        expect(await settings.find(WS, 'brand')).toBeNull();
    });
});
