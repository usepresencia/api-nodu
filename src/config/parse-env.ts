/**
 * Validação das variáveis de ambiente no boot.
 *
 * @module parse-env
 * @author presencia.com.br
 */
import { type Env, envSchema } from '@/config/env.schema.js';

/**
 * Valida as variáveis de ambiente; o app não sobe com variável inválida.
 *
 * @throws Error `Ambiente inválido: <variável>: <motivo>; ...`
 */
export function parseEnv(env: Record<string, unknown> = process.env): Env {
    const parsed = envSchema.safeParse(env);
    if (!parsed.success) {
        const issues = parsed.error.issues.map(i => `${i.path.join('.')}: ${i.message}`);
        throw new Error(`Ambiente inválido: ${issues.join('; ')}`);
    }
    return parsed.data;
}
