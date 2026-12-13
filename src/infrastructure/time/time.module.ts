/**
 * Módulo global do relógio.
 *
 * @module time.module
 * @author presencia.com.br
 */
import { SystemClock } from '@/infrastructure/time/system-clock.js';
import { CLOCK } from '@/infrastructure/time/time.tokens.js';
import { Global, Module } from '@nestjs/common';

/** Disponibiliza o `IClock` para toda a aplicação. */
@Global()
@Module({
    providers: [{ provide: CLOCK, useClass: SystemClock }],
    exports: [CLOCK],
})
export class TimeModule {}
