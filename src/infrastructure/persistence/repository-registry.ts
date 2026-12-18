/**
 * Fábricas centrais de repositórios públicos e transacionais.
 *
 * @module repository-registry
 * @author presencia.com.br
 */
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { AUDIT_LOG_REPOSITORY } from '@/domain/repositories/audit-log.repository.interface.js';
import { DEADLINE_RULE_REPOSITORY } from '@/domain/repositories/deadline-rule.repository.interface.js';
import { HOLIDAY_REPOSITORY } from '@/domain/repositories/holiday.repository.interface.js';
import { PRODUCT_METHOD_REPOSITORY } from '@/domain/repositories/product-method.repository.interface.js';
import { PRODUCT_REPOSITORY } from '@/domain/repositories/product.repository.interface.js';
import { PROFILE_REPOSITORY } from '@/domain/repositories/profile.repository.interface.js';
import { SETTING_REPOSITORY } from '@/domain/repositories/setting.repository.interface.js';
import type { TransactionalRepositories } from '@/domain/repositories/unit-of-work.interface.js';
import type { Prisma } from '@prisma/client';
import { AccessEventPrismaRepository } from './access-event.prisma.repository.js';
import { AuditLogPrismaRepository } from './audit-log.prisma.repository.js';
import { DeadlineRulePrismaRepository } from './deadline-rule.prisma.repository.js';
import { HolidayPrismaRepository } from './holiday.prisma.repository.js';
import { PrismaService } from './prisma.service.js';
import { ProductMethodPrismaRepository } from './product-method.prisma.repository.js';
import { ProductPrismaRepository } from './product.prisma.repository.js';
import { ProfilePrismaRepository } from './profile.prisma.repository.js';
import { SettingPrismaRepository } from './setting.prisma.repository.js';
import { VersionPrismaRepository } from './version.prisma.repository.js';

/** Fábricas dos repositórios que participam da unidade de trabalho. */
export const repositoryRegistry = {
    profiles: {
        token: PROFILE_REPOSITORY,
        create: (db: Prisma.TransactionClient, written?: Profile[]) =>
            new ProfilePrismaRepository(db, written),
    },
    audit: {
        token: AUDIT_LOG_REPOSITORY,
        create: (db: Prisma.TransactionClient) => new AuditLogPrismaRepository(db),
    },
    accessEvents: {
        token: undefined,
        create: (db: Prisma.TransactionClient) => new AccessEventPrismaRepository(db),
    },
    settings: {
        token: SETTING_REPOSITORY,
        create: (db: Prisma.TransactionClient) => new SettingPrismaRepository(db),
    },
    versions: {
        token: undefined,
        create: (db: Prisma.TransactionClient) => new VersionPrismaRepository(db),
    },
    productMethods: {
        token: PRODUCT_METHOD_REPOSITORY,
        create: (db: Prisma.TransactionClient) => new ProductMethodPrismaRepository(db),
    },
    products: {
        token: PRODUCT_REPOSITORY,
        create: (db: Prisma.TransactionClient) => new ProductPrismaRepository(db),
    },
    holidays: {
        token: HOLIDAY_REPOSITORY,
        create: (db: Prisma.TransactionClient) => new HolidayPrismaRepository(db),
    },
    deadlineRules: {
        token: DEADLINE_RULE_REPOSITORY,
        create: (db: Prisma.TransactionClient) => new DeadlineRulePrismaRepository(db),
    },
} satisfies {
    [K in keyof TransactionalRepositories]: {
        token: symbol | undefined;
        create: (db: Prisma.TransactionClient, written?: Profile[]) => TransactionalRepositories[K];
    };
};
/** Gera os providers públicos a partir das fábricas transacionais. */
export const repositoryProviders = Object.values(repositoryRegistry).flatMap(entry =>
    entry.token
        ? [
              {
                  provide: entry.token,
                  useFactory: (db: PrismaService) => entry.create(db),
                  inject: [PrismaService],
              },
          ]
        : [],
);
/** Monta os repositórios da transação com os perfis gravados e auditoria injetável. */
export function transactionalRepositories(
    db: Prisma.TransactionClient,
    written: Profile[],
    auditFactory: (db: Prisma.TransactionClient) => TransactionalRepositories['audit'],
): TransactionalRepositories {
    const repositories = Object.fromEntries(
        Object.entries(repositoryRegistry).map(([key, entry]) => [key, entry.create(db, written)]),
    ) as unknown as TransactionalRepositories;
    repositories.audit = auditFactory(db);
    return repositories;
}
