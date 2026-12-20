/**
 * Unidade de trabalho sobre uma transação interativa do Prisma.
 *
 * @module prisma-unit-of-work
 * @author presencia.com.br
 */
import { repositoryRegistry, transactionalRepositories } from './repository-registry.js';

import type { Profile } from '@/domain/profiles/profile.entity.js';
import type { IAuditLogRepository } from '@/domain/repositories/audit-log.repository.interface.js';
import type {
    IUnitOfWork,
    TransactionalRepositories,
} from '@/domain/repositories/unit-of-work.interface.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import type { Prisma } from '@prisma/client';

/** Como montar o repositório de auditoria de uma transação (os testes trocam por um que falha). */
type AuditRepositoryFactory = (tx: Prisma.TransactionClient) => IAuditLogRepository;

const defaultAuditFactory: AuditRepositoryFactory = tx => repositoryRegistry.audit.create(tx);

/** Roda o trabalho em `$transaction`: todos os repositórios compartilham a mesma conexão. */
export class PrismaUnitOfWork implements IUnitOfWork {
    constructor(
        private readonly prisma: PrismaService,
        private readonly auditFactory: AuditRepositoryFactory = defaultAuditFactory,
    ) {}

    async run<T>(
        work: (repos: TransactionalRepositories) => Promise<T>,
        identity?: { workspaceId: string; identityId: string },
    ): Promise<T> {
        const written: Profile[] = [];
        const result = await this.prisma.$transaction(async tx => {
            if (identity) {
                const resource = JSON.stringify([
                    'nodu-access',
                    identity.workspaceId,
                    identity.identityId,
                ]);
                await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${resource}, 0))::text`;
            }
            return work(transactionalRepositories(tx, written, this.auditFactory));
        });
        // Só com o commit feito o estado gravado dos perfis é renovado.
        for (const profile of written) profile.markPersisted();
        return result;
    }
}
