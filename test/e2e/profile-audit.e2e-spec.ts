/**
 * Teste de integração: a mudança do perfil e a auditoria entram na mesma transação.
 *
 * @module profile-audit.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { profileAudit } from '@/application/profiles/profile-audit.js';
import { RenameOwnProfileService } from '@/application/profiles/rename-own-profile.service.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import {
    AUDIT_LOG_REPOSITORY,
    type IAuditLogRepository,
} from '@/domain/repositories/audit-log.repository.interface.js';
import {
    type IProfileRepository,
    PROFILE_REPOSITORY,
} from '@/domain/repositories/profile.repository.interface.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { PrismaUnitOfWork } from '@/infrastructure/persistence/prisma-unit-of-work.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Test, type TestingModule } from '@nestjs/testing';
import { WS } from '@test/support/workspaces.js';
import { randomUUID } from 'node:crypto';
import { resetDatabase } from './support/database.js';

const now = new Date('2026-12-14T12:00:00.000Z');

async function seedProfile(repo: IProfileRepository) {
    return repo.createIfAbsent(
        WS,
        Profile.create({
            id: randomUUID(),
            workspaceId: WS,
            authSub: 'sub-audit',
            firebaseUid: null,
            email: 'ana@presencia.com.br',
            name: 'Ana',
            roles: [],
            now,
        }),
    );
}

describe('auditoria do perfil', () => {
    let moduleRef: TestingModule;
    let prisma: PrismaService;

    afterEach(async () => {
        await moduleRef.close();
    });

    async function boot(auditOverride?: IAuditLogRepository) {
        let builder = Test.createTestingModule({ imports: [AppModule] });
        if (auditOverride) {
            builder = builder.overrideProvider(UNIT_OF_WORK).useFactory({
                factory: (service: PrismaService) =>
                    new PrismaUnitOfWork(service, () => auditOverride),
                inject: [PrismaService],
            });
        }
        moduleRef = await builder.compile();
        await moduleRef.init();
        prisma = moduleRef.get(PrismaService);
        await resetDatabase(prisma);
    }

    it('RF-022: renomear grava o novo nome e a linha de auditoria', async () => {
        await boot();
        const profile = await seedProfile(moduleRef.get<IProfileRepository>(PROFILE_REPOSITORY));

        await moduleRef.get(RenameOwnProfileService).execute(WS, profile.id, 'Ana Souza');

        const [entry] = await moduleRef
            .get<IAuditLogRepository>(AUDIT_LOG_REPOSITORY)
            .latest(WS, 1);
        expect(entry).toMatchObject({
            actorId: profile.id,
            origin: 'user',
            entity: 'profiles',
            entityId: profile.id,
            action: 'update',
            before: { name: 'Ana' },
            after: { name: 'Ana Souza' },
        });
    });

    it('RF-022: mudança e auditoria entram na mesma transação', async () => {
        const failing: IAuditLogRepository = {
            append: () => Promise.reject(new Error('auditoria indisponível')),
            latest: () => Promise.resolve([]),
        };
        await boot(failing);
        const profile = await seedProfile(moduleRef.get<IProfileRepository>(PROFILE_REPOSITORY));

        await expect(
            moduleRef.get(RenameOwnProfileService).execute(WS, profile.id, 'Ana Souza'),
        ).rejects.toThrow('auditoria indisponível');

        expect((await prisma.profile.findUnique({ where: { id: profile.id } }))?.name).toBe('Ana');
    });

    it('o estado gravado da instância só é renovado depois do commit', async () => {
        const failing: IAuditLogRepository = {
            append: () => Promise.reject(new Error('auditoria indisponível')),
            latest: () => Promise.resolve([]),
        };
        await boot(failing);
        const seeded = await seedProfile(moduleRef.get<IProfileRepository>(PROFILE_REPOSITORY));
        const unitOfWork = moduleRef.get<IUnitOfWork>(UNIT_OF_WORK);
        const profile = (await moduleRef
            .get<IProfileRepository>(PROFILE_REPOSITORY)
            .findById(WS, seeded.id))!;
        const readAt = profile.persistedUpdatedAt;

        profile.rename('Ana Souza', new Date('2026-12-15T10:00:00.000Z'));
        await expect(
            unitOfWork.run(async ({ profiles, audit }) => {
                await profiles.save(WS, profile);
                await audit.append(WS, profileAudit(profile, profile.id));
            }),
        ).rejects.toThrow('auditoria indisponível');
        expect(profile.persistedUpdatedAt).toEqual(readAt);
        expect(profile.persistedProps()?.name).toBe('Ana');

        const ok = new PrismaUnitOfWork(prisma);
        await ok.run(({ profiles }) => profiles.save(WS, profile));
        expect(profile.persistedUpdatedAt).toEqual(profile.updatedAt);
        expect(profile.persistedProps()?.name).toBe('Ana Souza');
    });
});
