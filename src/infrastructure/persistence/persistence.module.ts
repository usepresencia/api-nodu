/**
 * Módulo global que liga as interfaces de repositório às implementações Prisma.
 *
 * @module persistence.module
 * @author presencia.com.br
 */
import { repositoryProviders } from './repository-registry.js';

import { DATABASE_HEALTH } from '@/domain/health/database-health.gateway.js';
import { ACCESS_LOG_REPOSITORY } from '@/domain/repositories/access-log.repository.interface.js';
import { AUDIT_LOG_REPOSITORY } from '@/domain/repositories/audit-log.repository.interface.js';
import { DEADLINE_RULE_REPOSITORY } from '@/domain/repositories/deadline-rule.repository.interface.js';
import { HOLIDAY_REPOSITORY } from '@/domain/repositories/holiday.repository.interface.js';
import { PRODUCT_REPOSITORY } from '@/domain/repositories/product.repository.interface.js';
import { PROFILE_REPOSITORY } from '@/domain/repositories/profile.repository.interface.js';
import { SETTING_REPOSITORY } from '@/domain/repositories/setting.repository.interface.js';
import { UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { AccessLogPrismaRepository } from '@/infrastructure/persistence/access-log.prisma.repository.js';
import { PrismaDatabaseHealth } from '@/infrastructure/persistence/prisma-database.health.js';
import { PrismaUnitOfWork } from '@/infrastructure/persistence/prisma-unit-of-work.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Global, Module } from '@nestjs/common';

/** Disponibiliza os repositórios e a checagem de saúde do banco. */
@Global()
@Module({
    providers: [
        ...repositoryProviders,
        {
            provide: ACCESS_LOG_REPOSITORY,
            useFactory: (prisma: PrismaService) => new AccessLogPrismaRepository(prisma),
            inject: [PrismaService],
        },
        {
            provide: UNIT_OF_WORK,
            useFactory: (prisma: PrismaService) => new PrismaUnitOfWork(prisma),
            inject: [PrismaService],
        },
        { provide: DATABASE_HEALTH, useClass: PrismaDatabaseHealth },
    ],
    exports: [
        PROFILE_REPOSITORY,
        AUDIT_LOG_REPOSITORY,
        ACCESS_LOG_REPOSITORY,
        SETTING_REPOSITORY,
        PRODUCT_REPOSITORY,
        HOLIDAY_REPOSITORY,
        DEADLINE_RULE_REPOSITORY,
        UNIT_OF_WORK,
        DATABASE_HEALTH,
    ],
})
export class PersistenceModule {}
