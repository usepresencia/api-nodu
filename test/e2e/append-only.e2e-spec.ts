/**
 * Teste de integração das tabelas somente inserção (auditoria e acessos).
 *
 * @module append-only.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Test, type TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { resetDatabase } from './support/database.js';

describe('tabelas somente inserção', () => {
    let moduleRef: TestingModule;
    let prisma: PrismaService;

    beforeAll(async () => {
        moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        await moduleRef.init();
        prisma = moduleRef.get(PrismaService);
    });

    beforeEach(async () => {
        await resetDatabase(prisma);
    });

    afterAll(async () => {
        await resetDatabase(prisma);
        await moduleRef.close();
    });

    it('RN-034: o banco recusa UPDATE e DELETE em audit_log e access_log', async () => {
        const id = randomUUID();
        const workspaceId = randomUUID();
        await prisma.$executeRaw`INSERT INTO audit_log (workspace_id, origin, entity, entity_id, action) VALUES (${workspaceId}::uuid, 'user', 'profiles', ${id}::uuid, 'insert')`;
        await prisma.$executeRaw`INSERT INTO access_log (workspace_id, kind, who, device) VALUES (${workspaceId}::uuid, 'login', 'team', 'Chrome')`;
        await expect(prisma.$executeRaw`UPDATE audit_log SET entity = 'x'`).rejects.toThrow(
            /somente inserção/,
        );
        await expect(prisma.$executeRaw`DELETE FROM audit_log`).rejects.toThrow(/somente inserção/);
        await expect(prisma.$executeRaw`UPDATE access_log SET device = 'x'`).rejects.toThrow(
            /somente inserção/,
        );
        await expect(prisma.$executeRaw`DELETE FROM access_log`).rejects.toThrow(
            /somente inserção/,
        );
    });
});
