/**
 * Relógio do sistema.
 *
 * @module system-clock
 * @author presencia.com.br
 */
import type { IClock } from '@/domain/clock.js';
import { Injectable } from '@nestjs/common';

/** Relógio real do processo. */
@Injectable()
export class SystemClock implements IClock {
    now(): Date {
        return new Date();
    }
}
