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
});
