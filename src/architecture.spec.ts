/**
 * Testes da regra de dependência entre as camadas (convenções, seção 3.2).
 *
 * @module architecture.spec
 * @author presencia.com.br
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap(name => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return sourceFiles(path);
        return path.endsWith('.ts') && !path.endsWith('.spec.ts') ? [path] : [];
    });
}

function forbiddenImports(layer: string, forbidden: string[]): string[] {
    return sourceFiles(join('src', layer)).flatMap(file =>
        [...readFileSync(file, 'utf8').matchAll(/from '([^']+)'/g)]
            .map(match => match[1])
            .filter(source => forbidden.some(prefix => source.startsWith(prefix)))
            .map(source => `${file} → ${source}`),
    );
}

function forbiddenCalls(dir: string, forbidden: string[]): string[] {
    return sourceFiles(join('src', dir)).flatMap(file => {
        const text = readFileSync(file, 'utf8');
        return forbidden.filter(call => text.includes(call)).map(call => `${file} → ${call}`);
    });
}

describe('regra de dependência das camadas', () => {
    it('o domínio não conhece Nest, Prisma nem as outras camadas', () => {
        expect(
            forbiddenImports('domain', [
                '@nestjs',
                '@prisma',
                '@/application',
                '@/infrastructure',
                '@/presentation',
            ]),
        ).toEqual([]);
    });

    it('a aplicação depende só do domínio', () => {
        expect(
            forbiddenImports('application', ['@/config', '@/infrastructure', '@/presentation']),
        ).toEqual([]);
    });

    it('a apresentação depende só da aplicação e do domínio', () => {
        expect(forbiddenImports('presentation', ['@/infrastructure'])).toEqual([]);
    });

    it('a configuração não depende das camadas', () => {
        expect(
            forbiddenImports('config', ['@/application', '@/infrastructure', '@/presentation']),
        ).toEqual([]);
    });

    it('o domínio não conhece status HTTP', () => {
        const http = sourceFiles(join('src', 'domain')).filter(file =>
            /\b(40[0-9]|50[0-9])\b/.test(readFileSync(file, 'utf8')),
        );
        expect(http).toEqual([]);
    });

    it('a infraestrutura não depende da apresentação', () => {
        expect(forbiddenImports('infrastructure', ['@/presentation'])).toEqual([]);
    });

    it('interfaces de repositório ficam em domain/repositories', () => {
        const misplaced = sourceFiles('src').filter(
            file =>
                file.endsWith('.repository.interface.ts') &&
                !file.startsWith(join('src', 'domain', 'repositories')),
        );
        expect(misplaced).toEqual([]);
    });

    it('RN-038: nenhum repositório apaga registros, fora a chave de config que volta ao padrão', () => {
        const settingBackToDefault = `${join('src', 'infrastructure', 'persistence', 'setting.prisma.repository.ts')} → .deleteMany(`;
        expect(
            forbiddenCalls(join('infrastructure', 'persistence'), ['.delete(', '.deleteMany(']),
        ).toEqual([settingBackToDefault]);
    });
});
