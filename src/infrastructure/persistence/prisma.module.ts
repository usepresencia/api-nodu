/**
 * Módulo global que expõe o cliente Prisma único do processo.
 *
 * @module prisma.module
 * @author presencia.com.br
 */
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Global, Module } from '@nestjs/common';

/** Disponibiliza o `PrismaService` (singleton) para toda a aplicação. */
@Global()
@Module({
    providers: [PrismaService],
    exports: [PrismaService],
})
export class PrismaModule {}
