/**
 * Contador de janela fixa em memória.
 *
 * @module fixed-window-counter
 * @author presencia.com.br
 */

type Window = { start: number; count: number };

/** Conta chamadas por chave em janelas fixas alinhadas ao relógio; a contagem é síncrona. */
export class FixedWindowCounter {
    private readonly windows = new Map<string, Window>();
    private lastSweepStart = Number.NEGATIVE_INFINITY;

    constructor(
        private readonly limit: number,
        private readonly windowMs: number,
    ) {}

    /** Quantidade de chaves com janela guardada. */
    get size(): number {
        return this.windows.size;
    }

    /** Registra uma chamada; recusada, informa os segundos até a janela abrir. */
    hit(key: string, now: Date): { allowed: boolean; retryAfterSeconds: number } {
        const time = now.getTime();
        const start = Math.floor(time / this.windowMs) * this.windowMs;
        this.dropExpired(start);
        const current = this.windows.get(key);
        const window = current ?? { start, count: 0 };
        if (window.count >= this.limit) {
            this.windows.set(key, window);
            return this.refusal(start, time);
        }
        window.count += 1;
        this.windows.set(key, window);
        return { allowed: true, retryAfterSeconds: 0 };
    }

    private refusal(start: number, time: number): { allowed: false; retryAfterSeconds: number } {
        return {
            allowed: false,
            retryAfterSeconds: Math.max(1, Math.ceil((start + this.windowMs - time) / 1000)),
        };
    }

    /** Varre no máximo uma vez por janela. */
    private dropExpired(currentStart: number): void {
        if (currentStart === this.lastSweepStart) return;
        this.lastSweepStart = currentStart;
        for (const [key, window] of this.windows) {
            if (window.start < currentStart) this.windows.delete(key);
        }
    }
}
