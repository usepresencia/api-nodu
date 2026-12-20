/**
 * Configuração dos testes e2e, que rodam contra o Postgres.
 *
 * @module vitest.config.e2e
 * @author presencia.com.br
 */
import { defineConfig } from 'vitest/config';

export default defineConfig({
    resolve: { tsconfigPaths: true },
    test: {
        globals: true,
        root: './',
        env: { TZ: 'UTC' },
        include: ['test/**/*.e2e-spec.ts'],
        globalSetup: ['./test/e2e/global-setup.ts'],
        setupFiles: ['./test/e2e/setup-env.ts'],
        fileParallelism: false,
        testTimeout: 30_000,
        hookTimeout: 30_000,
    },
});
