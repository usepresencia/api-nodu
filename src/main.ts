/**
 * Ponto de entrada da API: cria a aplicação Nest, aplica a configuração e começa a ouvir.
 *
 * @module main
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { configureApp } from '@/app.setup.js';
import type { Env } from '@/config/env.schema.js';
import { configureZodLocale } from '@/config/zod-locale.js';
import { ConsoleLogger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';

async function bootstrap() {
    configureZodLocale();
    const app = await NestFactory.create<NestExpressApplication>(AppModule, {
        // O webhook de acesso confere a assinatura sobre o corpo cru.
        rawBody: true,
        // O logger nasce antes do ConfigService, por isso lê o ambiente direto.
        // Uma linha JSON por evento em produção; em desenvolvimento o log legível.
        ...(process.env.NODE_ENV === 'production'
            ? { logger: new ConsoleLogger({ json: true, flattenParams: true }) }
            : {}),
    });
    app.enableShutdownHooks();
    configureApp(app);
    const port = app.get<ConfigService<Env, true>>(ConfigService).get('PORT', { infer: true });
    await app.listen(port);
}

bootstrap().catch(error => {
    console.error('Falha ao iniciar a aplicação Nest', error);
    process.exit(1);
});
