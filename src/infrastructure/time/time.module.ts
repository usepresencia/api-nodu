/**
 * Módulo global do relógio.
 *
 * @module time.module
 * @author presencia.com.br
 */
import { CLOCK } from '@/domain/clock.js';
import { SystemClock } from '@/infrastructure/time/system-clock.js';
import { Global, Module } from '@nestjs/common';

/** Disponibiliza o `IClock` para toda a aplicação. */
@Global()
@Module({
    providers: [{ provide: CLOCK, useClass: SystemClock }],
    exports: [CLOCK],
})
export class TimeModule {}
