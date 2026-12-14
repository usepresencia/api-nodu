/**
 * Testes do idioma das mensagens do zod.
 *
 * @module zod-locale.spec
 * @author presencia.com.br
 */
import { configureZodLocale } from '@/config/zod-locale.js';
import { z } from 'zod';

const message = (schema: z.ZodType, value: unknown) =>
    schema.safeParse(value).error?.issues[0]?.message;

describe('configureZodLocale', () => {
    it('mensagens em português, sem depender de quem importou o pipe', () => {
        configureZodLocale();
        expect(message(z.email(), 'ana@presencia')).toBe('Informe um e-mail válido.');
        expect(message(z.string(), 1)).toMatch(/^Entrada inválida/);
    });
});
