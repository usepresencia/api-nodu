/**
 * Unidade de trabalho sobre uma transação interativa do Prisma.
 *
 * @module prisma-unit-of-work
 * @author presencia.com.br
 */
import type { Profile } from '@/domain/profiles/profile.entity.js';
import type { IAuditLogRepository } from '@/domain/repositories/audit-log.repository.interface.js';
import type {
    IUnitOfWork,
    TransactionalRepositories,
} from '@/domain/repositories/unit-of-work.interface.js';
import { AccessEventPrismaRepository } from '@/infrastructure/persistence/access-event.prisma.repository.js';
import { AuditLogPrismaRepository } from '@/infrastructure/persistence/audit-log.prisma.repository.js';
import { DeadlineRulePrismaRepository } from '@/infrastructure/persistence/deadline-rule.prisma.repository.js';
import { HolidayPrismaRepository } from '@/infrastructure/persistence/holiday.prisma.repository.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { ProductPrismaRepository } from '@/infrastructure/persistence/product.prisma.repository.js';
import { ProfilePrismaRepository } from '@/infrastructure/persistence/profile.prisma.repository.js';
import { SettingPrismaRepository } from '@/infrastructure/persistence/setting.prisma.repository.js';
import { VersionPrismaRepository } from '@/infrastructure/persistence/version.prisma.repository.js';
import type { Prisma } from '@prisma/client';

/** Como montar o repositório de auditoria de uma transação (os testes trocam por um que falha). */
export type AuditRepositoryFactory = (tx: Prisma.TransactionClient) => IAuditLogRepository;

const defaultAuditFactory: AuditRepositoryFactory = tx => new AuditLogPrismaRepository(tx);

/** Roda o trabalho em `$transaction`: todos os repositórios compartilham a mesma conexão. */
export class PrismaUnitOfWork implements IUnitOfWork {
    constructor(
        private readonly prisma: PrismaService,
        private readonly auditFactory: AuditRepositoryFactory = defaultAuditFactory,
    ) {}

    async run<T>(work: (repos: TransactionalRepositories) => Promise<T>): Promise<T> {
        const written: Profile[] = [];
        const result = await this.prisma.$transaction(tx =>
            work({
                profiles: new ProfilePrismaRepository(tx, written),
                audit: this.auditFactory(tx),
                accessEvents: new AccessEventPrismaRepository(tx),
                settings: new SettingPrismaRepository(tx),
                versions: new VersionPrismaRepository(tx),
                products: new ProductPrismaRepository(tx),
                holidays: new HolidayPrismaRepository(tx),
                deadlineRules: new DeadlineRulePrismaRepository(tx),
            }),
        );
        // Só com o commit feito o estado gravado dos perfis é renovado.
        for (const profile of written) profile.markPersisted();
        return result;
    }
}
