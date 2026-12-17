/**
 * Configuração dos testes unitários (arquivos `*.spec.ts` ao lado do código).
 *
 * @module vitest.config
 * @author presencia.com.br
 */
import { defineConfig } from 'vitest/config';

export default defineConfig({
    resolve: { tsconfigPaths: true },
    test: {
        globals: true,
        root: './',
        env: { TZ: 'UTC' },
        include: ['src/**/*.spec.ts', 'scripts/**/*.spec.ts', 'test/support/**/*.spec.ts'],
        setupFiles: ['./test/support/setup-zod.ts'],
        coverage: {
            provider: 'v8',
            include: ['src/**/*.ts'],
            exclude: [
                'src/**/*.spec.ts',
                'src/**/*.module.ts',
                'src/**/*.interface.ts',
                'src/**/*.tokens.ts',
                'src/**/*.decorator.ts',
                'src/**/*.controller.ts',
                'src/**/*.types.ts',
                'src/main.ts',
                'src/app.setup.ts',
                'src/infrastructure/persistence/**',
            ],
            thresholds: {
                statements: 80,
                branches: 75,
                functions: 80,
                lines: 80,
            },
        },
    },
});
