/**
 * Idioma das mensagens do zod: português, com a mensagem própria de e-mail inválido.
 *
 * @module zod-locale
 * @author presencia.com.br
 */
import { z } from 'zod';

/** Configura o idioma do zod e a mensagem de e-mail inválido. */
export function configureZodLocale(): void {
    z.config({
        ...z.locales.pt(),
        customError: issue =>
            issue.code === 'invalid_format' && issue.format === 'email'
                ? 'Informe um e-mail válido.'
                : undefined,
    });
}
