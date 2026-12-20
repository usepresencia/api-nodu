/**
 * Testes do relógio do sistema.
 *
 * @module system-clock.spec
 * @author presencia.com.br
 */
import { SystemClock } from '@/infrastructure/time/system-clock.js';

describe('SystemClock', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('devolve o instante atual', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-14T12:00:00.000Z'));
        expect(new SystemClock().now()).toEqual(new Date('2026-12-14T12:00:00.000Z'));
    });
});
