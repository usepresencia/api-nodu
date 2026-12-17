/**
 * Configuração da aplicação HTTP compartilhada entre o boot e os testes e2e.
 *
 * @module app.setup
 * @author presencia.com.br
 */
import { buildCorsOptions, parseCorsOrigins } from '@/config/cors.config.js';
import type { Env } from '@/config/env.schema.js';
import {
    CORRELATION_HEADER,
    correlationIdMiddleware,
} from '@/presentation/common/correlation-id.js';
import { securityHeaders } from '@/presentation/common/security-headers.js';
import { GlobalExceptionFilter } from '@/presentation/filters/global-exception.filter.js';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';

/** Limite do corpo JSON (RNF-009). */
const JSON_BODY_LIMIT = '1mb';

/**
 * Aplica o middleware de correlação, os cabeçalhos de segurança, o limite do corpo JSON (o corpo cru
 * continua disponível se a aplicação foi criada com `rawBody`), o prefixo `api/v1`, o CORS e o
 * filtro global de erros.
 */
export function configureApp(app: NestExpressApplication): void {
    const config = app.get<ConfigService<Env, true>>(ConfigService);

    app.disable('x-powered-by');
    app.use(correlationIdMiddleware);
    app.use(
        securityHeaders({ production: config.get('NODE_ENV', { infer: true }) === 'production' }),
    );
    app.useBodyParser('json', { limit: JSON_BODY_LIMIT });
    app.setGlobalPrefix('api/v1');
    app.enableCors(
        buildCorsOptions(parseCorsOrigins(config.get('CORS_ALLOWED_ORIGINS', { infer: true })), [
            CORRELATION_HEADER,
        ]),
    );
    app.useGlobalFilters(new GlobalExceptionFilter());
}
