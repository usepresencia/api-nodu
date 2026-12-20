/**
 * Testes do pipe de validação com zod.
 *
 * @module zod-validation.pipe.spec
 * @author presencia.com.br
 */
import { ZodValidationPipe } from '@/presentation/pipes/zod-validation.pipe.js';
import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';

const pipe = new ZodValidationPipe(z.object({ name: z.string().min(2) }));

describe('ZodValidationPipe', () => {
    it('devolve o valor validado', () => {
        expect(pipe.transform({ name: 'Ana', extra: 1 }, { type: 'body' })).toEqual({
            name: 'Ana',
        });
    });

    it('responde 400 com os erros por campo', () => {
        try {
            pipe.transform({ name: 'A' }, { type: 'body' });
            expect.unreachable();
        } catch (error) {
            expect(error).toBeInstanceOf(BadRequestException);
            expect((error as BadRequestException).getResponse()).toMatchObject({
                message: 'Revise as informações e tente novamente.',
                errors: { name: [expect.any(String)] },
            });
        }
    });

    it('as mensagens de campo saem em português', () => {
        const messages = (schema: z.ZodType, value: unknown) => {
            try {
                new ZodValidationPipe(schema).transform(value, { type: 'body' });
            } catch (error) {
                const { errors } = (error as BadRequestException).getResponse() as {
                    errors: Record<string, string[]>;
                };
                return Object.values(errors).flat();
            }
            return [];
        };
        expect(messages(z.object({ email: z.email() }), { email: 'ana@presencia' })).toEqual([
            'Informe um e-mail válido.',
        ]);
        expect(messages(z.object({ name: z.string() }), { name: 1 })[0]).toMatch(
            /^Entrada inválida/,
        );
    });
});
