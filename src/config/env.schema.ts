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

    /** Emissor dos access tokens aceitos (o login central). */
    AUTH_ISSUER: z.url('AUTH_ISSUER precisa ser uma URL'),

    /** E-mails que nascem administradores no primeiro acesso, separados por vírgula. */
    INITIAL_ADMIN_EMAILS: z.string().optional(),

    /** Origens permitidas para CORS, separadas por vírgula. */
    CORS_ALLOWED_ORIGINS: z.string().optional(),
});

/** Variáveis de ambiente já validadas. */
export type Env = z.infer<typeof envSchema>;
