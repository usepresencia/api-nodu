/**
 * Schema das variáveis de ambiente da API.
 *
 * @module env.schema
 * @author presencia.com.br
 */
import { z } from 'zod';

/** Variáveis de ambiente aceitas pela API, com os valores padrão. */
export const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().positive().default(3333),

    DATABASE_URL: z.string().min(1, 'DATABASE_URL é obrigatória'),
    PG_POOL_MAX: z.coerce.number().int().positive().default(10),

    /** Origens permitidas para CORS, separadas por vírgula. */
    CORS_ALLOWED_ORIGINS: z.string().optional(),
});

/** Variáveis de ambiente já validadas. */
export type Env = z.infer<typeof envSchema>;
