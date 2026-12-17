/**
 * Teste e2e do histórico e da restauração das chaves de configuração no Postgres.
 *
 * @module versions.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { UpdateSettingService } from '@/application/settings/update-setting.service.js';
import { RestoreVersionService } from '@/application/versions/restore-version.service.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import {
    type IProfileRepository,
    PROFILE_REPOSITORY,
} from '@/domain/repositories/profile.repository.interface.js';
import { UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { AuditLogPrismaRepository } from '@/infrastructure/persistence/audit-log.prisma.repository.js';
import { PrismaUnitOfWork } from '@/infrastructure/persistence/prisma-unit-of-work.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Test, type TestingModule } from '@nestjs/testing';
import { WS } from '@test/support/workspaces.js';
import { randomUUID } from 'node:crypto';
import { resetDatabase } from './support/database.js';

const now = new Date('2026-12-17T12:00:00.000Z');
const ctx = { workspaceName: 'Agência Teste' };

describe('versões das chaves de configuração no Postgres', () => {
    let moduleRef: TestingModule;
    let prisma: PrismaService;

    afterEach(async () => {
        await moduleRef.close();
    });

    /** Sobe a aplicação; com `failAfterAudit`, a auditoria grava a linha e então falha. */
    async function boot(failAfterAudit = false): Promise<Profile> {
        let builder = Test.createTestingModule({ imports: [AppModule] });
        if (failAfterAudit) {
            builder = builder.overrideProvider(UNIT_OF_WORK).useFactory({
                factory: (service: PrismaService) =>
                    new PrismaUnitOfWork(service, tx => ({
                        append: async (workspaceId, entry) => {
                            await new AuditLogPrismaRepository(tx).append(workspaceId, entry);
                            throw new Error('falha depois da auditoria');
                        },
                        latest: () => Promise.resolve([]),
                    })),
                inject: [PrismaService],
            });
        }
        moduleRef = await builder.compile();
        await moduleRef.init();
        prisma = moduleRef.get(PrismaService);
        await resetDatabase(prisma);
        return moduleRef.get<IProfileRepository>(PROFILE_REPOSITORY).createIfAbsent(
            WS,
            Profile.create({
                id: randomUUID(),
                workspaceId: WS,
                authSub: 'sub-owner',
                firebaseUid: null,
                email: 'owner@presencia.com.br',
                name: 'Dona',
                roles: ['owner'],
                now,
            }),
        );
    }

    it('falha no meio da transação desfaz a linha de config e a auditoria já gravadas', async () => {
        const owner = await boot(true);
        await expect(
            moduleRef
                .get(UpdateSettingService)
                .execute(WS, owner, 'brand', { agency: 'Aurora', contact: '' }, 0, ctx),
        ).rejects.toThrow('falha depois da auditoria');

        expect(await prisma.setting.count()).toBe(0);
        expect(await prisma.auditLog.count()).toBe(0);
        expect(await prisma.settingVersion.count()).toBe(0);
    });

    it('restaurar uma versão grava a seguinte com o valor dela, sem apagar o histórico', async () => {
        const owner = await boot();
        const update = moduleRef.get(UpdateSettingService);
        await update.execute(WS, owner, 'brand', { agency: 'Primeira', contact: '' }, 0, ctx);
        await update.execute(WS, owner, 'brand', { agency: 'Segunda', contact: '' }, 1, ctx);

        expect(
            await moduleRef
                .get(RestoreVersionService)
                .execute(WS, owner, { kind: 'config', key: 'brand' }, 1, 2),
        ).toBe(3);

        const row = await prisma.setting.findFirstOrThrow({ where: { key: 'brand' } });
        expect(row).toMatchObject({ value: { agency: 'Primeira', contact: '' }, version: 3 });
        const versions = await prisma.settingVersion.findMany({ orderBy: { version: 'asc' } });
        expect(versions.map(v => [v.version, v.restoredFrom])).toEqual([
            [1, null],
            [2, null],
            [3, 1],
        ]);
        expect(await prisma.auditLog.count({ where: { entityId: row.id } })).toBe(3);
    });
});
