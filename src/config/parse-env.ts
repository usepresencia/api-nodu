/**
 * Validação das variáveis de ambiente no boot.
 *
 * @module parse-env
 * @author presencia.com.br
 */
import { type Env, envSchema } from '@/config/env.schema.js';

/**
 * Valida as variáveis de ambiente; o app não sobe com variável inválida. Converte `\n` literais da
 * chave privada do Firebase em quebras de linha.
 *
 * @throws Error `Ambiente inválido: <variável>: <motivo>; ...`
 */
export function parseEnv(env: Record<string, unknown> = process.env): Env {
    const privateKey = env.FIREBASE_PRIVATE_KEY;
    const parsed = envSchema.safeParse({
        ...env,
        FIREBASE_PRIVATE_KEY:
            typeof privateKey === 'string' ? privateKey.replace(/\\n/g, '\n') : privateKey,
    });
    if (!parsed.success) {
        const issues = parsed.error.issues.map(i => `${i.path.join('.')}: ${i.message}`);
        throw new Error(`Ambiente inválido: ${issues.join('; ')}`);
    }
    return parsed.data;
}
