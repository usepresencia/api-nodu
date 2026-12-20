/**
 * Testes da restauração de uma versão.
 *
 * @module restore-version.service.spec
 * @author presencia.com.br
 */
import { SETTING_RESOURCE } from '@/application/settings/setting-resource.js';
import { UpdateSettingService } from '@/application/settings/update-setting.service.js';
import { commitVersionedChange } from '@/application/versions/commit-versioned-change.js';
import { RestoreVersionService } from '@/application/versions/restore-version.service.js';
import type { Subject } from '@/application/versions/versioned-subject.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { FakeVersionedResource } from '@test/support/fake-versioned-resource.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemorySettingRepository } from '@test/support/in-memory-setting.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';
import { InMemoryVersionRepository } from '@test/support/in-memory-version.repository.js';
import { seedTeam } from '@test/support/seed-team.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-17T12:00:00.000Z');
const subject: Subject = { kind: 'product', code: 'visao' };

async function setup() {
    const profiles = new InMemoryProfileRepository();
    await seedTeam(profiles, WS, now);
    const versions = new InMemoryVersionRepository();
    const resource = new FakeVersionedResource();
    resource.seed(WS, subject, 'v0');
    const unitOfWork = new InMemoryUnitOfWork(profiles, undefined, undefined, { versions });
    const clock = { now: () => now };
    for (const [index, value] of ['A', 'B', 'C'].entries()) {
        await commitVersionedChange(
            { unitOfWork, clock },
            {
                workspaceId: WS,
                actorId: 'owner-1',
                subject,
                expectedVersion: index,
                value,
                restoredFrom: null,
                resource,
            },
        );
    }
    const service = new RestoreVersionService(unitOfWork, clock, { product: resource });
    const owner = (await profiles.findById(WS, 'owner-1')) as Profile;
    const sales = (await profiles.findById(WS, 'p1')) as Profile;
    return { versions, resource, service, owner, sales, audit: unitOfWork.audit };
}

describe('RestoreVersionService', () => {
    it('restaurar a versão 2 de 3 grava a 4 com restoredFrom 2 e o valor da 2', async () => {
        const { versions, resource, service, owner, audit } = await setup();
        expect(await service.execute(WS, owner, subject, 2, 3)).toBe(4);
        expect((await versions.list(WS, 'product:visao'))[0]).toEqual({
            version: 4,
            value: 'B',
            restoredFrom: 2,
            createdBy: 'owner-1',
            createdAt: now,
        });
        expect(await resource.current(null, WS, subject)).toEqual({ version: 4, value: 'B' });
        expect(audit.entries).toHaveLength(4);
    });

    it('restaurar a versão 0 passa valor nulo ao recurso e grava restoredFrom 0', async () => {
        const { versions, resource, service, owner } = await setup();
        expect(await service.execute(WS, owner, subject, 0, 3)).toBe(4);
        expect((await versions.list(WS, 'product:visao'))[0]).toMatchObject({
            version: 4,
            value: null,
            restoredFrom: 0,
        });
        expect(resource.writes.at(-1)?.value).toBeNull();
    });

    it('versão inexistente responde NOT_FOUND e nada é gravado', async () => {
        const { versions, service, owner } = await setup();
        await expect(service.execute(WS, owner, subject, 5, 3)).rejects.toMatchObject({
            code: 'NOT_FOUND',
            message: 'Versão não encontrada.',
        });
        expect(await versions.latest(WS, 'product:visao')).toBe(3);
    });

    it('assunto de outra empresa responde NOT_FOUND e nada é gravado', async () => {
        const { versions, service, owner } = await setup();
        await expect(service.execute(OTHER_WS, owner, subject, 2, 3)).rejects.toMatchObject({
            code: 'NOT_FOUND',
        });
        expect(await versions.latest(OTHER_WS, 'product:visao')).toBe(0);
        expect(await versions.latest(WS, 'product:visao')).toBe(3);
    });

    it('tipo de assunto sem recurso registrado responde NOT_FOUND', async () => {
        const { service, owner } = await setup();
        await expect(
            service.execute(WS, owner, { kind: 'config', key: 'brand' }, 0, 0),
        ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    });

    it('versão lida desatualizada responde CONFLICT', async () => {
        const { versions, service, owner } = await setup();
        await expect(service.execute(WS, owner, subject, 1, 2)).rejects.toMatchObject({
            code: 'CONFLICT',
        });
        expect(await versions.latest(WS, 'product:visao')).toBe(3);
    });
});

describe('restauração das configurações', () => {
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
        it('restaurar uma versão que troca o código de um item atual responde VALUE_INVALID e nada é gravado', async () => {
            const { settings, versions, owner, save, restore, audit } = await setup();
            await save('a | X', 0);
            await save('b | Y', 1);
            await save('c | X', 2);
            await expect(restore.execute(WS, owner, checklist, 1, 3)).rejects.toMatchObject({
                code: 'VALUE_INVALID',
                message: 'O código de "X" não pode mudar.',
            });
            expect(await versions.latest(WS, 'config:publication_checklist')).toBe(3);
            expect((await settings.find(WS, 'publication_checklist'))?.value).toEqual([
                { id: 'c', name: 'X' },
            ]);
            expect(audit.entries).toHaveLength(3);
        });

        it('restaurar versão zero repõe o checklist vazio', async () => {
            const { settings, versions, owner, save, restore } = await setup();
            await save('item | Item', 0);
            expect(await restore.execute(WS, owner, checklist, 0, 1)).toBe(2);
            expect((await settings.find(WS, 'publication_checklist'))?.value).toBeNull();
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
            expect(await restore.execute(WS, owner, { kind: 'config', key: 'brand' }, 1, 1)).toBe(
                2,
            );
            const trimmed = { agency: 'Aurora', contact: 'Ana' };
            expect((await settings.find(WS, 'brand'))?.value).toEqual(trimmed);
            expect(await versions.find(WS, 'config:brand', 2)).toMatchObject({
                value: trimmed,
                restoredFrom: 1,
            });
        });
    });
});
