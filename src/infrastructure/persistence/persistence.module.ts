/**
 * Módulo global que liga as interfaces de repositório às implementações Prisma.
 *
 * @module persistence.module
 * @author presencia.com.br
 */
import { repositoryProviders } from './repository-registry.js';

import { DATABASE_HEALTH } from '@/domain/health/database-health.gateway.js';
import { ACCESS_LOG_REPOSITORY } from '@/domain/repositories/access-log.repository.interface.js';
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
        ...repositoryProviders.map(provider => provider.provide),
        ACCESS_LOG_REPOSITORY,
        UNIT_OF_WORK,
        DATABASE_HEALTH,
    ],
})
export class PersistenceModule {}
