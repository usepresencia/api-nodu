/**
 * Módulo da rota de saúde.
 *
 * @module health.module
 * @author presencia.com.br
 */
import { HealthController } from '@/presentation/health/health.controller.js';
import { Module } from '@nestjs/common';

/** Registra o `HealthController`. */
@Module({ controllers: [HealthController] })
export class HealthModule {}
