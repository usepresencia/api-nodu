/**
 * Limpeza do banco entre os testes e2e.
 *
 * @module database
 * @author presencia.com.br
 */
import type { PrismaService } from '@/infrastructure/persistence/prisma.service.js';

/** Esvazia as tabelas de dados; `TRUNCATE` passa pelo gatilho das tabelas somente inserção e respeita a FK entre elas. */
export async function resetDatabase(prisma: PrismaService): Promise<void> {
    await prisma.$executeRawUnsafe(
        'TRUNCATE access_log, audit_log, profiles, access_events_applied, config, config_versions, products, product_methods, holidays, deadline_rules',
    );
}
