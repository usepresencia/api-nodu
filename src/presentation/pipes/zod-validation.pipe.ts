/**
 * Validação de entrada com schemas zod.
 *
 * @module zod-validation.pipe
 * @author presencia.com.br
 */
import {
    type ArgumentMetadata,
    BadRequestException,
    Injectable,
    type PipeTransform,
} from '@nestjs/common';
import { z } from 'zod';

// Mensagens de campo em português (o web as mostra ao lado do campo).
z.config({
    ...z.locales.pt(),
    customError: issue =>
        issue.code === 'invalid_format' && issue.format === 'email'
            ? 'Informe um e-mail válido.'
            : undefined,
});

/** Valida o valor com o schema; em falha responde 400 com os erros por campo. */
@Injectable()
export class ZodValidationPipe implements PipeTransform {
    constructor(private readonly schema: z.ZodType) {}

    transform(value: unknown, _metadata: ArgumentMetadata): unknown {
        const result = this.schema.safeParse(value);
        if (result.success) return result.data;
        throw new BadRequestException({
            message: 'Revise as informações e tente novamente.',
            errors: z.flattenError(result.error).fieldErrors,
        });
    }
}
