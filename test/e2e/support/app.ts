/**
 * Montagem da aplicação Nest dos testes e2e, igual ao boot, contra o banco real.
 *
 * @module app
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { configureApp } from '@/app.setup.js';
import { CLOCK } from '@/domain/clock.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { RATE_LIMIT } from '@/presentation/common/rate-limit.guard.js';
import type { Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';

/** Ajustes opcionais da aplicação de teste. */
export interface StartAppOptions {
    /** Relógio fixo no lugar do real. */
    clock?: { now: () => Date };
    /** Controladores a mais, só do teste (rotas que forçam erros, por exemplo). */
    controllers?: Type[];
    /** Limite de requisições no lugar do configurado. */
    rateLimit?: { limit: number; windowMs: number };
    /** Desliga o log do Nest, para testes que forçam erros internos. */
    silent?: boolean;
}

/** Aplicação iniciada, o Prisma dela e um atalho do supertest para ela. */
export interface StartedApp {
    app: NestExpressApplication;
    prisma: PrismaService;
    /** Cliente HTTP do supertest ligado à aplicação. */
    http: () => ReturnType<typeof request>;
}

/** Sobe a aplicação como o boot faz (com o corpo cru, para o webhook). Feche com `app.close()`. */
export async function startApp(options: StartAppOptions = {}): Promise<StartedApp> {
    let builder = Test.createTestingModule({
        imports: [AppModule],
        controllers: options.controllers ?? [],
    });
    if (options.clock) builder = builder.overrideProvider(CLOCK).useValue(options.clock);
    if (options.rateLimit)
        builder = builder.overrideProvider(RATE_LIMIT).useValue(options.rateLimit);
    const moduleRef = await builder.compile();
    const app = moduleRef.createNestApplication<NestExpressApplication>({ rawBody: true });
    configureApp(app);
    if (options.silent) app.useLogger(false);
    await app.init();
    return { app, prisma: app.get(PrismaService), http: () => request(app.getHttpServer()) };
}
