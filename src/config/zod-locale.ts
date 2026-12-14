/**
 * Idioma das mensagens do zod: português, com a mensagem própria de e-mail inválido.
 *
 * @module zod-locale
 * @author presencia.com.br
 */
import { z } from 'zod';

/**
 * Configura o zod do processo. Chamada uma vez no início do `main.ts` e no setup dos testes, antes
 * de qualquer schema ser avaliado, para que o idioma não dependa da ordem em que os módulos carregam.
 */
export function configureZodLocale(): void {
    z.config({
        ...z.locales.pt(),
        customError: issue =>
            issue.code === 'invalid_format' && issue.format === 'email'
                ? 'Informe um e-mail válido.'
                : undefined,
    });
}
