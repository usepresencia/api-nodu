/**
 * Testes da restauração do checklist: a mesma regra de código estável da gravação.
 *
 * @module restore-checklist.spec
 * @author presencia.com.br
 */
import { SETTING_RESOURCE } from '@/application/settings/setting-resource.js';
import { UpdateSettingService } from '@/application/settings/update-setting.service.js';
import { RestoreVersionService } from '@/application/versions/restore-version.service.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import type { TransactionalRepositories } from '@/domain/repositories/unit-of-work.interface.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemorySettingRepository } from '@test/support/in-memory-setting.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';
import { InMemoryVersionRepository } from '@test/support/in-memory-version.repository.js';
import { seedTeam } from '@test/support/seed-team.js';
import { WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-17T12:00:00.000Z');
const checklist = { kind: 'config', key: 'publication_checklist' } as const;

async function setup() {
    const profiles = new InMemoryProfileRepository();
    await seedTeam(profiles, WS, now);
    const settings = new InMemorySettingRepository();
    const versions = new InMemoryVersionRepository();
    const unitOfWork = new InMemoryUnitOfWork(profiles, undefined, undefined, {
        settings,
        versions,
    });
    const clock = { now: () => now };
    const owner = (await profiles.findById(WS, 'owner-1')) as Profile;
    const update = new UpdateSettingService(unitOfWork, clock);
    const restore = new RestoreVersionService(unitOfWork, clock, { config: SETTING_RESOURCE });
    const save = (text: string, version: number) =>
        update.execute(WS, owner, 'publication_checklist', text, version);
    return { settings, versions, owner, save, restore, audit: unitOfWork.audit };
}

describe('restaurar o checklist', () => {
    it('restaurar uma versão que troca o código de um item atual responde SETTING_INVALID e nada é gravado', async () => {
        const { settings, versions, owner, save, restore, audit } = await setup();
        await save('a | X', 0);
        await save('b | Y', 1);
        await save('c | X', 2);
        await expect(restore.execute(WS, owner, checklist, 1, 3)).rejects.toMatchObject({
            code: 'SETTING_INVALID',
            message: 'O código de "X" não pode mudar.',
        });
        expect(await versions.latest(WS, 'config:publication_checklist')).toBe(3);
        expect((await settings.find(WS, 'publication_checklist'))?.value).toEqual([
            { id: 'c', name: 'X' },
        ]);
        expect(audit.entries).toHaveLength(3);
    });

    it('restaurar o padrão depois de recriar um item do padrão com outro código responde SETTING_INVALID', async () => {
        const { versions, owner, save, restore } = await setup();
        await save('ssl | SSL ativo (cadeado)', 0);
        await save('outro | Domínio apontado e site no ar', 1);
        await expect(restore.execute(WS, owner, checklist, 0, 2)).rejects.toMatchObject({
            code: 'SETTING_INVALID',
        });
        expect(await versions.latest(WS, 'config:publication_checklist')).toBe(2);
    });

    it('restaurar uma versão que mantém os códigos é aceito', async () => {
        const { owner, save, restore } = await setup();
        await save('a | X', 0);
        await save('a | X\nb | Y', 1);
        expect(await restore.execute(WS, owner, checklist, 1, 2)).toBe(3);
        expect(await restore.execute(WS, owner, checklist, 0, 3)).toBe(4);
    });
});

describe('restaurar a marca', () => {
    it('versão antiga com espaços: a linha e a versão nova guardam o mesmo valor aparado', async () => {
        const { settings, versions, owner, restore } = await setup();
        await versions.append(WS, 'config:brand', {
            version: 1,
            value: { agency: '  Aurora  ', contact: ' Ana ' },
            restoredFrom: null,
            createdBy: 'owner-1',
            createdAt: now,
        });
        expect(await restore.execute(WS, owner, { kind: 'config', key: 'brand' }, 1, 1)).toBe(2);
        const trimmed = { agency: 'Aurora', contact: 'Ana' };
        expect((await settings.find(WS, 'brand'))?.value).toEqual(trimmed);
        expect(await versions.find(WS, 'config:brand', 2)).toMatchObject({
            value: trimmed,
            restoredFrom: 1,
        });
    });
});

describe('SETTING_RESOURCE.write', () => {
    it('valor não nulo fora do formato da chave responde SETTING_INVALID e nada é gravado', async () => {
        const settings = new InMemorySettingRepository();
        const repos = {
            settings,
            versions: new InMemoryVersionRepository(),
        } as unknown as TransactionalRepositories;
        const brand = { kind: 'config', key: 'brand' } as const;
        await expect(
            SETTING_RESOURCE.write(repos, WS, brand, { agency: 'A' }, 'owner-1', 1, now),
        ).rejects.toMatchObject({ code: 'SETTING_INVALID' });
        expect(await settings.find(WS, 'brand')).toBeNull();
    });
});
