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
        window.count += 1;
        this.windows.set(key, window);
        if (window.count <= this.limit) return { allowed: true, retryAfterSeconds: 0 };
        return {
            allowed: false,
            retryAfterSeconds: Math.max(1, Math.ceil((start + this.windowMs - time) / 1000)),
        };
    }

    private dropExpired(currentStart: number): void {
        for (const [key, window] of this.windows) {
            if (window.start < currentStart) this.windows.delete(key);
        }
    }
}
