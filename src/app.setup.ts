/**
 * Configuração da aplicação HTTP compartilhada entre o boot e os testes e2e.
 *
 * @module app.setup
 * @author presencia.com.br
 */
import { buildCorsOptions, parseCorsOrigins } from '@/config/cors.config.js';
import type { Env } from '@/config/env.schema.js';
import { correlationIdMiddleware } from '@/infrastructure/logging/correlation-id.js';
import { GlobalExceptionFilter } from '@/presentation/filters/global-exception.filter.js';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';

/** Aplica o middleware de correlação, o prefixo `api/v1`, o CORS e o filtro global de erros. */
export function configureApp(app: NestExpressApplication): void {
    const config = app.get<ConfigService<Env, true>>(ConfigService);

    app.use(correlationIdMiddleware);
    app.setGlobalPrefix('api/v1');
    app.enableCors(
        buildCorsOptions(parseCorsOrigins(config.get('CORS_ALLOWED_ORIGINS', { infer: true }))),
    );
    app.useGlobalFilters(new GlobalExceptionFilter());
}
