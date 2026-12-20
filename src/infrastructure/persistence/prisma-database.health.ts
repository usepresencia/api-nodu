/**
 * Checagem de saúde do banco pelo Prisma.
 *
 * @module prisma-database.health
 * @author presencia.com.br
 */
import type { IDatabaseHealth } from '@/domain/health/database-health.gateway.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Injectable } from '@nestjs/common';

/** Implementação Prisma do `IDatabaseHealth`: consulta `SELECT 1`. */
@Injectable()
export class PrismaDatabaseHealth implements IDatabaseHealth {
    constructor(private readonly prisma: PrismaService) {}

    async check(): Promise<void> {
        await this.prisma.$queryRaw`SELECT 1`;
    }
}
