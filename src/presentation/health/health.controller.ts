/**
 * Rota de saúde usada pelo deploy para saber se a API e o banco respondem.
 *
 * @module health.controller
 * @author presencia.com.br
 */
import { DATABASE_HEALTH, type IDatabaseHealth } from '@/domain/health/database-health.gateway.js';
import { Public } from '@/presentation/auth/public.decorator.js';
import { Controller, Get, Inject } from '@nestjs/common';

/** Responde `GET /api/v1/health` depois de consultar o banco. */
@Controller('health')
export class HealthController {
    constructor(@Inject(DATABASE_HEALTH) private readonly database: IDatabaseHealth) {}

    @Public()
    @Get()
    async check() {
        await this.database.check();
        return { status: 'ok' };
    }
}
