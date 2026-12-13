/**
 * Módulo global que liga as interfaces de repositório às implementações Prisma.
 *
 * @module persistence.module
 * @author presencia.com.br
 */
import { PROFILE_REPOSITORY } from '@/domain/repositories/profile.repository.interface.js';
import { ProfilePrismaRepository } from '@/infrastructure/persistence/profile.prisma.repository.js';
import { Global, Module } from '@nestjs/common';

/** Disponibiliza os repositórios para os casos de uso. */
@Global()
@Module({
    providers: [{ provide: PROFILE_REPOSITORY, useClass: ProfilePrismaRepository }],
    exports: [PROFILE_REPOSITORY],
})
export class PersistenceModule {}
