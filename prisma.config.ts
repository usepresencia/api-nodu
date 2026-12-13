/**
 * Configuração do Prisma: schema, pasta das migrações e conexão.
 *
 * @module prisma.config
 * @author presencia.com.br
 */
import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

export default defineConfig({
    schema: 'prisma/schema.prisma',
    migrations: {
        path: 'prisma/migrations',
    },
    datasource: {
        url: env('DATABASE_URL'),
    },
});
