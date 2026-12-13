/**
 * Rota de saúde usada pelo deploy para saber se a API e o banco respondem.
 *
 * @module health.controller
 * @author presencia.com.br
 */
import { Public } from '@/infrastructure/auth/public.decorator.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Controller, Get } from '@nestjs/common';

/** Responde `GET /api/v1/health` depois de consultar o banco. */
@Controller('health')
export class HealthController {
    constructor(private readonly prisma: PrismaService) {}

    @Public()
    @Get()
    async check() {
        await this.prisma.$queryRaw`SELECT 1`;
        return { status: 'ok' };
    }
}
