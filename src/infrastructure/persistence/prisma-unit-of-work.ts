/**
 * Unidade de trabalho sobre uma transação interativa do Prisma.
 *
 * @module prisma-unit-of-work
 * @author presencia.com.br
 */
import type { IAuditLogRepository } from '@/domain/repositories/audit-log.repository.interface.js';
import type {
    IUnitOfWork,
    TransactionalRepositories,
} from '@/domain/repositories/unit-of-work.interface.js';
import { AuditLogPrismaRepository } from '@/infrastructure/persistence/audit-log.prisma.repository.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { ProfilePrismaRepository } from '@/infrastructure/persistence/profile.prisma.repository.js';
import type { Prisma } from '@prisma/client';

/** Como montar o repositório de auditoria de uma transação (os testes trocam por um que falha). */
export type AuditRepositoryFactory = (tx: Prisma.TransactionClient) => IAuditLogRepository;

const defaultAuditFactory: AuditRepositoryFactory = tx => new AuditLogPrismaRepository(tx);

/** Roda o trabalho em `$transaction`: perfis e auditoria compartilham a mesma conexão. */
export class PrismaUnitOfWork implements IUnitOfWork {
    constructor(
        private readonly prisma: PrismaService,
        private readonly auditFactory: AuditRepositoryFactory = defaultAuditFactory,
    ) {}

    run<T>(work: (repos: TransactionalRepositories) => Promise<T>): Promise<T> {
        return this.prisma.$transaction(tx =>
            work({ profiles: new ProfilePrismaRepository(tx), audit: this.auditFactory(tx) }),
        );
    }
}
