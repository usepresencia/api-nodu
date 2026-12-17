/**
 * Testes da leitura da marca da empresa.
 *
 * @module get-brand.service.spec
 * @author presencia.com.br
 */
import { GetBrandService } from '@/application/settings/get-brand.service.js';
import { InMemorySettingRepository } from '@test/support/in-memory-setting.repository.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-17T12:00:00.000Z');
const row = { key: 'brand', version: 1, updatedAt: now, updatedBy: 'owner-1' } as const;

describe('GetBrandService', () => {
    it('sem marca gravada, ou com valor nulo, usa o nome da empresa', async () => {
        const settings = new InMemorySettingRepository();
        const service = new GetBrandService(settings);
        expect(await service.execute(WS, { workspaceName: 'Aurora' })).toEqual({
            agency: 'Aurora',
            contact: '',
        });
        await settings.upsert(WS, { ...row, value: null });
        expect(await service.execute(WS, { workspaceName: 'Aurora' })).toEqual({
            agency: 'Aurora',
            contact: '',
        });
    });

    it('marca gravada vale só para a empresa dela', async () => {
        const settings = new InMemorySettingRepository();
        await settings.upsert(WS, { ...row, value: { agency: 'Marca A', contact: 'Ana' } });
        const service = new GetBrandService(settings);
        expect(await service.execute(WS, { workspaceName: 'A' })).toEqual({
            agency: 'Marca A',
            contact: 'Ana',
        });
        expect(await service.execute(OTHER_WS, { workspaceName: 'B' })).toEqual({
            agency: 'B',
            contact: '',
        });
    });
});
