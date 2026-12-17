/**
 * Testes do contador de janela fixa.
 *
 * @module fixed-window-counter.spec
 * @author presencia.com.br
 */
import { FixedWindowCounter } from '@/presentation/common/fixed-window-counter.js';

const START = new Date('2026-12-17T12:00:00.000Z');
const at = (ms: number) => new Date(START.getTime() + ms);

describe('FixedWindowCounter', () => {
    it('aceita até o limite e recusa a 121ª chamada da mesma chave no minuto', () => {
        const counter = new FixedWindowCounter(120, 60_000);
        for (let i = 0; i < 120; i += 1) {
            expect(counter.hit('a', at(10_000)).allowed).toBe(true);
        }
        expect(counter.hit('a', at(20_000))).toEqual({ allowed: false, retryAfterSeconds: 40 });
    });

    it('arredonda os segundos para cima', () => {
        const counter = new FixedWindowCounter(1, 60_000);
        counter.hit('a', at(0));
        expect(counter.hit('a', at(59_500))).toEqual({ allowed: false, retryAfterSeconds: 1 });
    });

    it('outra chave não é afetada', () => {
        const counter = new FixedWindowCounter(1, 60_000);
        counter.hit('a', at(0));
        expect(counter.hit('a', at(1)).allowed).toBe(false);
        expect(counter.hit('b', at(1)).allowed).toBe(true);
    });

    it('na virada da janela volta a aceitar', () => {
        const counter = new FixedWindowCounter(1, 60_000);
        counter.hit('a', at(0));
        expect(counter.hit('a', at(59_999)).allowed).toBe(false);
        expect(counter.hit('a', at(60_000)).allowed).toBe(true);
    });

    it('apaga as janelas vencidas ao contar', () => {
        const counter = new FixedWindowCounter(1, 60_000);
        counter.hit('a', at(0));
        counter.hit('b', at(0));
        counter.hit('c', at(61_000));
        expect(counter.size).toBe(1);
    });

    it('varre as janelas no máximo uma vez por janela', () => {
        const counter = new FixedWindowCounter(5, 60_000);
        const iterate = vi.spyOn(Map.prototype, Symbol.iterator);
        try {
            counter.hit('a', at(0));
            counter.hit('b', at(1_000));
            counter.hit('a', at(2_000));
            expect(iterate).toHaveBeenCalledTimes(1);
            counter.hit('a', at(61_000));
            counter.hit('b', at(62_000));
            expect(iterate).toHaveBeenCalledTimes(2);
        } finally {
            iterate.mockRestore();
        }
    });

    it('pedido recusado não incrementa o contador', () => {
        const counter = new FixedWindowCounter(2, 60_000);
        for (let i = 0; i < 10; i += 1) counter.hit('a', at(1_000));
        const windows = (counter as unknown as { windows: Map<string, { count: number }> }).windows;
        expect(windows.get('a')?.count).toBe(2);
    });
});
