/**
 * Teste de integração do repositório de version com o PostgreSQL.
 *
 * @module version-repository.e2e-spec
 * @author presencia.com.br
 */
import { VersionPrismaRepository } from '@/infrastructure/persistence/version.prisma.repository.js';

import { AppModule } from '@/app.module.js';
import {
    type ISettingRepository,
    SETTING_REPOSITORY,
} from '@/domain/repositories/setting.repository.interface.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { type IVersionRepository } from '@/domain/repositories/version.repository.interface.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Test, type TestingModule } from '@nestjs/testing';
import { OTHER_WS, WS } from '@test/support/workspaces.js';
import { randomUUID } from 'node:crypto';
import { resetDatabase } from './support/database.js';

const ACTOR = randomUUID();
const now = new Date('2026-12-17T12:00:00.000Z');

/** Comandos de uma migração depois do marcador, um por vez. */

describe('repositório de versões', () => {
    let moduleRef: TestingModule;
    let prisma: PrismaService;
    let settings: ISettingRepository;
    let versions: IVersionRepository;
    let unitOfWork: IUnitOfWork;

    beforeAll(async () => {
        moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        await moduleRef.init();
        prisma = moduleRef.get(PrismaService);
        settings = moduleRef.get(SETTING_REPOSITORY);
        versions = new VersionPrismaRepository(prisma);
        unitOfWork = moduleRef.get(UNIT_OF_WORK);
    });

    beforeEach(async () => {
        await resetDatabase(prisma);
    });

    afterAll(async () => {
        await moduleRef.close();
    });

    describe('versões', () => {
        it('sem linhas a última versão é 0', async () => {
            expect(await versions.latest(WS, 'config:brand')).toBe(0);
        });

        it('acrescenta, lista da mais nova para a mais antiga e isola a empresa', async () => {
            await versions.append(WS, 'config:brand', {
                version: 1,
                value: { agency: 'A', contact: '' },
                restoredFrom: null,
                createdBy: ACTOR,
                createdAt: now,
            });
            await versions.append(WS, 'config:brand', {
                version: 2,
                value: null,
                restoredFrom: 0,
                createdBy: ACTOR,
                createdAt: now,
            });

            expect(await versions.latest(WS, 'config:brand')).toBe(2);
            expect((await versions.list(WS, 'config:brand')).map(v => v.version)).toEqual([2, 1]);
            expect((await versions.list(WS, 'config:brand'))[0]).toEqual({
                version: 2,
                value: null,
                restoredFrom: 0,
                createdBy: ACTOR,
                createdAt: now,
            });
            expect(await versions.latest(OTHER_WS, 'config:brand')).toBe(0);
            expect(await versions.list(OTHER_WS, 'config:brand')).toEqual([]);
            expect(await versions.find(WS, 'config:brand', 1)).toEqual({
                version: 1,
                value: { agency: 'A', contact: '' },
                restoredFrom: null,
                createdBy: ACTOR,
                createdAt: now,
            });
            expect(await versions.find(WS, 'config:brand', 3)).toBeNull();
            expect(await versions.find(OTHER_WS, 'config:brand', 1)).toBeNull();
        });

        it('a mesma versão do mesmo assunto gravada de novo responde CONFLICT, não erro cru', async () => {
            const record = {
                version: 1,
                value: 1,
                restoredFrom: null,
                createdBy: ACTOR,
                createdAt: now,
            };
            await versions.append(WS, 'product:visao', record);
            await expect(versions.append(WS, 'product:visao', record)).rejects.toMatchObject({
                code: 'CONFLICT',
                message:
                    'Alguém alterou isto enquanto você editava. Recarregue para ver a versão atual.',
            });
        });

        it('duas transações gravando a mesma versão: a segunda responde CONFLICT e é desfeita', async () => {
            const record = {
                version: 1,
                value: 'primeira',
                restoredFrom: null,
                createdBy: ACTOR,
                createdAt: now,
            };
            await unitOfWork.run(repos => repos.versions.append(WS, 'config:brand', record));
            await expect(
                unitOfWork.run(async repos => {
                    await repos.settings.upsert(WS, {
                        key: 'brand',
                        value: { agency: 'Segunda', contact: '' },
                        version: 1,
                        updatedBy: ACTOR,
                        updatedAt: now,
                    });
                    await repos.versions.append(WS, 'config:brand', {
                        ...record,
                        value: 'segunda',
                    });
                }),
            ).rejects.toMatchObject({ code: 'CONFLICT' });
            expect(await settings.find(WS, 'brand')).toBeNull();
            expect((await versions.list(WS, 'config:brand')).map(v => v.value)).toEqual([
                'primeira',
            ]);
        });
    });
});
