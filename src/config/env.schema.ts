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

    /** Origens permitidas para CORS, separadas por vírgula. */
    CORS_ALLOWED_ORIGINS: z.string().optional(),

    /** Workspace da agência no login central, onde ficam os vínculos do produto `nodu`. */
    NODU_WORKSPACE_ID: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/, 'NODU_WORKSPACE_ID inválido'),
    /** Nome da agência, exibido na NODU. */
    NODU_WORKSPACE_NAME: z.string().min(1, 'NODU_WORKSPACE_NAME é obrigatória'),

    /** Segredo do webhook de acesso do login central (gerado no cadastro do produto). */
    ACCESS_WEBHOOK_SECRET: z
        .string()
        .min(32, 'ACCESS_WEBHOOK_SECRET precisa ter ao menos 32 caracteres'),

    /** Segredo anterior, aceito junto com o atual só durante uma troca de segredo; vazio é ausente. */
    ACCESS_WEBHOOK_SECRET_PREVIOUS: z.preprocess(
        value => (value === '' ? undefined : value),
        z
            .string()
            .min(32, 'ACCESS_WEBHOOK_SECRET_PREVIOUS precisa ter ao menos 32 caracteres')
            .optional(),
    ),
});

/** Variáveis de ambiente já validadas. */
export type Env = z.infer<typeof envSchema>;
