/**
 * Schema das variáveis de ambiente da API.
 *
 * @module env.schema
 * @author presencia.com.br
 */
import { z } from 'zod';

const optionalText = z.preprocess(
    value => (value === '' ? undefined : value),
    z.string().min(1).optional(),
);

/** Variáveis de ambiente aceitas pela API, com os valores padrão. */
export const envSchema = z
    .object({
        NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
        PORT: z.coerce.number().int().positive().default(3333),

        DATABASE_URL: z.string().min(1, 'DATABASE_URL é obrigatória'),
        PG_POOL_MAX: z.coerce.number().int().positive().default(10),

        /** Emissor dos access tokens aceitos (o login central). */
        AUTH_ISSUER: z.url('AUTH_ISSUER precisa ser uma URL'),

        /** E-mails que nascem proprietários no primeiro acesso, separados por vírgula. */
        INITIAL_OWNER_EMAILS: z.string().optional(),

        /** Origens permitidas para CORS, separadas por vírgula. */
        CORS_ALLOWED_ORIGINS: z.string().optional(),

        /** Projeto Firebase da Presencia (o mesmo do login central). */
        FIREBASE_PROJECT_ID: z.string().min(1, 'FIREBASE_PROJECT_ID é obrigatória'),
        /** Conta de serviço do Admin SDK; sem ela vale a credencial padrão da aplicação. */
        FIREBASE_CLIENT_EMAIL: optionalText,
        FIREBASE_PRIVATE_KEY: optionalText,
        /** Emulador do Firestore em desenvolvimento, lido pelo Admin SDK no `process.env`. */
        FIRESTORE_EMULATOR_HOST: optionalText,

        /** Empresa (workspace) da agência no Firestore, onde ficam os membros do produto `nodu`. */
        NODU_WORKSPACE_ID: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/, 'NODU_WORKSPACE_ID inválido'),
        NODU_WORKSPACE_NAME: z.string().min(1, 'NODU_WORKSPACE_NAME é obrigatória'),

        /** Segredo do webhook de acesso do login central (gerado no cadastro do produto). */
        ACCESS_WEBHOOK_SECRET: z
            .string()
            .min(32, 'ACCESS_WEBHOOK_SECRET precisa ter ao menos 32 caracteres'),
    })
    .refine(env => Boolean(env.FIREBASE_CLIENT_EMAIL) === Boolean(env.FIREBASE_PRIVATE_KEY), {
        message: 'FIREBASE_CLIENT_EMAIL e FIREBASE_PRIVATE_KEY devem ser definidas juntas',
        path: ['FIREBASE_CLIENT_EMAIL'],
    })
    .refine(env => env.NODE_ENV !== 'production' || !env.FIRESTORE_EMULATOR_HOST, {
        message: 'FIRESTORE_EMULATOR_HOST não pode ser usada em produção',
        path: ['FIRESTORE_EMULATOR_HOST'],
    });

/** Variáveis de ambiente já validadas. */
export type Env = z.infer<typeof envSchema>;
