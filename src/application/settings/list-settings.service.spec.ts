/**
 * Testes da leitura das configurações da empresa.
 *
 * @module list-settings.service.spec
 * @author presencia.com.br
 */
import { ListSettingsService } from '@/application/settings/list-settings.service.js';
import { SETTING_RESOURCE } from '@/application/settings/setting-resource.js';
import { commitVersionedChange } from '@/application/versions/commit-versioned-change.js';
import { SETTINGS } from '@/domain/settings/setting-registry.js';

import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemorySettingRepository } from '@test/support/in-memory-setting.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';
import { InMemoryVersionRepository } from '@test/support/in-memory-version.repository.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-17T12:00:00.000Z');
const ctx = { workspaceName: 'Agência Aurora' };

function setup() {
    const unitOfWork = new InMemoryUnitOfWork(
        new InMemoryProfileRepository(),
        undefined,
        undefined,
        {
            settings: new InMemorySettingRepository(),
            versions: new InMemoryVersionRepository(),
        },
    );
    const commitBrand = (value: unknown, expectedVersion: number, restoredFrom: number | null) =>
        commitVersionedChange(
            { unitOfWork, clock: { now: () => now } },
            {
                workspaceId: WS,
                actorId: 'owner-1',
                subject: { kind: 'config', key: 'brand' },
                expectedVersion,
                value,
                restoredFrom,
                resource: SETTING_RESOURCE,
            },
        );
    return { service: new ListSettingsService(unitOfWork), commitBrand };
}

describe('ListSettingsService', () => {
    it('sem nada gravado: todas as chaves com o padrão e versão 0', async () => {
        const { service } = setup();
        expect(await service.execute(WS, ctx)).toEqual({
            brand: {
                value: { agency: 'Agência Aurora', contact: '' },
                version: 0,
                isDefault: true,
            },
            publication_checklist: {
                value: SETTINGS.publication_checklist.defaultValue(ctx),
                version: 0,
                isDefault: true,
            },
            business_hours: {
                value: { start: '08:00', end: '18:00' },
                version: 0,
                isDefault: true,
            },
        });
    });

    it('chave gravada traz o valor e a versão; outra empresa segue o padrão', async () => {
        const { service, commitBrand } = setup();
        await commitBrand({ agency: 'Aurora', contact: 'Ana' }, 0, null);
        expect((await service.execute(WS, ctx)).brand).toEqual({
            value: { agency: 'Aurora', contact: 'Ana' },
            version: 1,
            isDefault: false,
        });
        expect((await service.execute(OTHER_WS, { workspaceName: 'Outra' })).brand).toEqual({
            value: { agency: 'Outra', contact: '' },
            version: 0,
            isDefault: true,
        });
    });

    it('depois de restaurar o padrão: valor calculado com o nome atual e a última versão', async () => {
        const { service, commitBrand } = setup();
        await commitBrand({ agency: 'Aurora', contact: 'Ana' }, 0, null);
        await commitBrand(null, 1, 0);
        expect((await service.execute(WS, { workspaceName: 'Nome Novo' })).brand).toEqual({
            value: { agency: 'Nome Novo', contact: '' },
            version: 2,
            isDefault: true,
        });
    });
});
