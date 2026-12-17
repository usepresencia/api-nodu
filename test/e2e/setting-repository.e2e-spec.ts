/**
 * Teste de integração de setting-repository com o PostgreSQL.
 *
 * @module setting-repository.e2e-spec
 * @author presencia.com.br
 */

import { AppModule } from '@/app.module.js';
import {
    type ISettingRepository,
    SETTING_REPOSITORY,
} from '@/domain/repositories/setting.repository.interface.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Test, type TestingModule } from '@nestjs/testing';
import { OTHER_WS, WS } from '@test/support/workspaces.js';
import { randomUUID } from 'node:crypto';
import { resetDatabase } from './support/database.js';

const ACTOR = randomUUID();
const now = new Date('2026-12-17T12:00:00.000Z');

/** Comandos de uma migração depois do marcador, um por vez. */

describe('repositórios de configurações', () => {
    let moduleRef: TestingModule;
    let prisma: PrismaService;
    let settings: ISettingRepository;

    beforeAll(async () => {
        moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        await moduleRef.init();
        prisma = moduleRef.get(PrismaService);
        settings = moduleRef.get(SETTING_REPOSITORY);
    });

    beforeEach(async () => {
        await resetDatabase(prisma);
    });

    afterAll(async () => {
        await moduleRef.close();
    });

    describe('configurações', () => {
        it('grava, atualiza e lê a chave só na empresa', async () => {
            const row = {
                key: 'brand' as const,
                value: { agency: 'Presencia', contact: '' },
                version: 1,
                updatedAt: now,
                updatedBy: ACTOR,
            };
            await settings.upsert(WS, row);
            await settings.upsert(WS, {
                ...row,
                value: { agency: 'Nova', contact: 'Ana' },
                version: 2,
            });

            expect(await settings.find(WS, 'brand')).toEqual({
                ...row,
                value: { agency: 'Nova', contact: 'Ana' },
                version: 2,
            });
            expect(await settings.find(OTHER_WS, 'brand')).toBeNull();
        });

        it('volta ao padrão gravando valor nulo, sem apagar a linha', async () => {
            const row = {
                key: 'brand' as const,
                value: { agency: 'Presencia', contact: '' },
                version: 1,
                updatedAt: now,
                updatedBy: ACTOR,
            };
            await settings.upsert(WS, row);
            await settings.upsert(WS, { ...row, value: null, version: 2 });

            expect(await settings.find(WS, 'brand')).toEqual({ ...row, value: null, version: 2 });
            expect(await settings.find(OTHER_WS, 'brand')).toBeNull();
        });
    });
});
