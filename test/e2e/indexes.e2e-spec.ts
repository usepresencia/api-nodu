/**
 * Teste de integração dos índices de consulta: existem e as tabelas por empresa começam por workspace_id.
 *
 * @module indexes.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Test, type TestingModule } from '@nestjs/testing';

const expected = [
    {
        table: 'audit_log',
        name: 'audit_log_workspace_id_id_idx',
        columns: '(workspace_id, id DESC)',
    },
    {
        table: 'access_log',
        name: 'access_log_workspace_id_profile_id_occurred_at_idx',
        columns: '(workspace_id, profile_id, occurred_at)',
    },
];

describe('índices de consulta', () => {
    let moduleRef: TestingModule;
    let prisma: PrismaService;

    beforeAll(async () => {
        moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        await moduleRef.init();
        prisma = moduleRef.get(PrismaService);
    });

    afterAll(async () => {
        await moduleRef.close();
    });

    it.each(expected)('$name existe em $table e começa por workspace_id', async e => {
        const rows = await prisma.$queryRaw<{ indexdef: string }[]>`
            SELECT indexdef FROM pg_indexes
            WHERE schemaname = 'public' AND tablename = ${e.table} AND indexname = ${e.name}`;
        expect(rows).toHaveLength(1);
        expect(rows[0]?.indexdef).toContain(e.columns);
        expect(rows[0]?.indexdef).toContain('(workspace_id');
    });
});
