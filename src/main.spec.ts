/**
 * Regressões da ordem de carregamento do ambiente no bootstrap.
 *
 * @module main.spec
 * @author presencia.com.br
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const runner = `
const { createRequire } = require('node:module');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const root = process.argv[2];
const nativeRequire = createRequire(resolve(root, 'package.json'));
const ts = nativeRequire('typescript');
const { ConfigModule } = nativeRequire('@nestjs/config');
function load(file) {
    const source = readFileSync(resolve(root, file), 'utf8');
    const compiled = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const module = { exports: {} };
    new Function('require', 'module', 'exports', compiled)(stubRequire, module, module.exports);
    return module.exports;
}
function stubRequire(id) {
    if (id === '@/app.module.js') {
        ConfigModule.forRoot({ validate: config => load('src/config/parse-env.ts').parseEnv(config) })
            .catch(() => { console.log('INVALID_CONFIG'); process.exitCode = 1; });
        return { AppModule: class AppModule {} };
    }
    if (id === '@/app.setup.js') return { configureApp() {} };
    if (id === '@/config/parse-env.js') return load('src/config/parse-env.ts');
    if (id === '@/config/env.schema.js') return load('src/config/env.schema.ts');
    if (id === '@/config/zod-locale.js') return load('src/config/zod-locale.ts');
    if (id === '@nestjs/core') return { NestFactory: { async create(module, options) {
        console.log(JSON.stringify({ created: true, productionLogger: !!options.logger, rawBody: options.rawBody }));
        return { enableShutdownHooks() {}, get() { return { get() { return 3333; } }; }, async listen() {} };
    } } };
    return nativeRequire(id);
}
load('src/main.ts');
`;

describe('bootstrap com ambiente fornecido apenas por arquivo', () => {
    it.each([
        ['production', 0],
        ['invalid', 1],
    ])('carrega e valida NODE_ENV=%s antes de criar a aplicação', (nodeEnv, exitCode) => {
        const directory = mkdtempSync(join(tmpdir(), 'nodu-bootstrap-'));
        try {
            writeFileSync(
                join(directory, '.env'),
                [
                    'DATABASE_URL=postgresql://synthetic:synthetic@localhost:1/synthetic',
                    'AUTH_ISSUER=https://synthetic.invalid',
                    `ACCESS_WEBHOOK_SECRET=${'s'.repeat(32)}`,
                    `NODE_ENV=${nodeEnv}`,
                ].join('\n'),
            );
            const script = join(directory, 'runner.cjs');
            writeFileSync(script, runner);
            const result = spawnSync(process.execPath, [script, resolve('.')], {
                cwd: directory,
                env: { TZ: 'UTC' },
                encoding: 'utf8',
                timeout: 15000,
            });
            expect(result.error).toBeUndefined();
            expect(result.status, result.stderr).toBe(exitCode);
            if (exitCode === 0) {
                expect(result.stdout.trim()).toBe(
                    JSON.stringify({ created: true, productionLogger: true, rawBody: true }),
                );
                expect(result.stderr).toBe('');
            } else {
                expect(result.stdout, result.stderr).toContain('INVALID_CONFIG');
                expect(result.stdout).not.toContain('"created":true');
            }
        } finally {
            rmSync(directory, { recursive: true, force: true });
        }
    });
});
