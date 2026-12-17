/**
 * Testes da gravação de uma chave de configuração.
 *
 * @module update-setting.service.spec
 * @author presencia.com.br
 */
import { UpdateSettingService } from '@/application/settings/update-setting.service.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { SETTINGS } from '@/domain/settings/setting-key.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemorySettingRepository } from '@test/support/in-memory-setting.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';
import { InMemoryVersionRepository } from '@test/support/in-memory-version.repository.js';
import { seedTeam } from '@test/support/seed-team.js';
import { WS } from '@test/support/workspaces.js';
import { z } from 'zod';

const now = new Date('2026-12-17T12:00:00.000Z');

async function setup() {
    const profiles = new InMemoryProfileRepository();
    await seedTeam(profiles, WS, now);
    const settings = new InMemorySettingRepository();
    const versions = new InMemoryVersionRepository();
    const unitOfWork = new InMemoryUnitOfWork(profiles, undefined, undefined, {
        settings,
        versions,
    });
    const service = new UpdateSettingService(unitOfWork, { now: () => now });
    const owner = (await profiles.findById(WS, 'owner-1')) as Profile;
    const sales = (await profiles.findById(WS, 'p1')) as Profile;
    return { settings, versions, service, owner, sales, audit: unitOfWork.audit };
}

describe('UpdateSettingService', () => {
    it('grava a marca válida como versão 1, com histórico e auditoria', async () => {
        const { settings, versions, service, owner, audit } = await setup();
        const value = { agency: 'Aurora', contact: 'Ana' };
        expect(await service.execute(WS, owner, 'brand', value, 0)).toEqual({
            value,
            version: 1,
        });
        expect(await settings.find(WS, 'brand')).toMatchObject({ value, version: 1 });
        expect((await versions.list(WS, 'config:brand'))[0]).toMatchObject({
            version: 1,
            value,
            restoredFrom: null,
            createdBy: 'owner-1',
        });
        expect(audit.entries).toEqual([expect.objectContaining({ entity: 'config' })]);
    });

    it('valor fora do formato responde SETTING_INVALID e nada é gravado', async () => {
        const { versions, service, owner } = await setup();
        await expect(
            service.execute(WS, owner, 'brand', { agency: 'A', contact: '' }, 0),
        ).rejects.toMatchObject({ code: 'SETTING_INVALID' });
        await expect(
            service.execute(WS, owner, 'business_hours', { start: '18:00', end: '08:00' }, 0),
        ).rejects.toMatchObject({
            code: 'SETTING_INVALID',
            message: 'O início do expediente deve ser anterior ao fim.',
        });
        expect(await versions.latest(WS, 'config:brand')).toBe(0);
    });

    it('valor sem mensagem do zod responde SETTING_INVALID com "Valor inválido."', async () => {
        const { service, owner } = await setup();
        vi.spyOn(SETTINGS.brand.schema, 'safeParse').mockReturnValueOnce({
            success: false,
            error: new z.ZodError([]),
        } as never);
        await expect(
            service.execute(WS, owner, 'brand', { agency: 'Aurora', contact: '' }, 0),
        ).rejects.toMatchObject({ code: 'SETTING_INVALID', message: 'Valor inválido.' });
    });

    it('papel fora dos que gravam a chave responde FORBIDDEN', async () => {
        const { versions, service, sales } = await setup();
        await expect(
            service.execute(WS, sales, 'brand', { agency: 'Aurora', contact: '' }, 0),
        ).rejects.toMatchObject({ code: 'FORBIDDEN' });
        expect(await versions.latest(WS, 'config:brand')).toBe(0);
    });

    it('versão lida desatualizada responde CONFLICT', async () => {
        const { service, owner } = await setup();
        await service.execute(WS, owner, 'brand', { agency: 'Aurora', contact: '' }, 0);
        await expect(
            service.execute(WS, owner, 'brand', { agency: 'Outra', contact: '' }, 0),
        ).rejects.toMatchObject({ code: 'CONFLICT' });
    });

    it('o checklist chega como texto e é gravado já lido pelo parser', async () => {
        const { settings, service, owner } = await setup();
        const text = 'dominio | Domínio apontado e site no ar\n\n  Revisão final  \n';
        const result = await service.execute(WS, owner, 'publication_checklist', text, 0);
        const items = [
            { id: 'dominio', name: 'Domínio apontado e site no ar' },
            { id: 'revisao_final', name: 'Revisão final' },
        ];
        expect(result).toEqual({ value: items, version: 1 });
        expect((await settings.find(WS, 'publication_checklist'))?.value).toEqual(items);
    });

    it('o checklist nunca é gravado cru: lista em vez de texto responde SETTING_INVALID', async () => {
        const { versions, service, owner } = await setup();
        await expect(
            service.execute(WS, owner, 'publication_checklist', [{ id: 'x', name: 'X' }], 0),
        ).rejects.toMatchObject({ code: 'SETTING_INVALID' });
        expect(await versions.latest(WS, 'config:publication_checklist')).toBe(0);
    });

    it('checklist que troca o código de um item do padrão responde SETTING_INVALID', async () => {
        const { versions, service, owner } = await setup();
        await expect(
            service.execute(
                WS,
                owner,
                'publication_checklist',
                'outro | Domínio apontado e site no ar',
                0,
            ),
        ).rejects.toMatchObject({
            code: 'SETTING_INVALID',
            message: 'O código de "Domínio apontado e site no ar" não pode mudar.',
        });
        expect(await versions.latest(WS, 'config:publication_checklist')).toBe(0);
    });

    it('checklist que troca o código de um item gravado antes responde SETTING_INVALID', async () => {
        const { service, owner } = await setup();
        await service.execute(WS, owner, 'publication_checklist', 'revisao | Revisão', 0);
        await expect(
            service.execute(WS, owner, 'publication_checklist', 'final | Revisão', 1),
        ).rejects.toMatchObject({ code: 'SETTING_INVALID' });
    });

    it('checklist com versão lida desatualizada responde CONFLICT antes de comparar os códigos', async () => {
        const { service, owner } = await setup();
        await service.execute(WS, owner, 'publication_checklist', 'revisao | Revisão', 0);
        await expect(
            service.execute(WS, owner, 'publication_checklist', 'final | Revisão', 0),
        ).rejects.toMatchObject({ code: 'CONFLICT' });
    });
});
