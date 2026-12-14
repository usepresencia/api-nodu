/**
 * Módulo global que liga as interfaces de repositório às implementações Prisma.
 *
 * @module persistence.module
 * @author presencia.com.br
 */
import { DATABASE_HEALTH } from '@/domain/health/database-health.gateway.js';
import { PROFILE_REPOSITORY } from '@/domain/repositories/profile.repository.interface.js';
import { PrismaDatabaseHealth } from '@/infrastructure/persistence/prisma-database.health.js';
import { ProfilePrismaRepository } from '@/infrastructure/persistence/profile.prisma.repository.js';
import { Global, Module } from '@nestjs/common';

/** Disponibiliza os repositórios e a checagem de saúde do banco. */
@Global()
@Module({
    providers: [
        { provide: PROFILE_REPOSITORY, useClass: ProfilePrismaRepository },
        { provide: DATABASE_HEALTH, useClass: PrismaDatabaseHealth },
    ],
    exports: [PROFILE_REPOSITORY, DATABASE_HEALTH],
})
export class PersistenceModule {}
