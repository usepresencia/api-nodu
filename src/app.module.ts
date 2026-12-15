/**
 * Módulo raiz: configuração validada, persistência e módulos de apresentação.
 *
 * @module app.module
 * @author presencia.com.br
 */
import { parseEnv } from '@/config/parse-env.js';
import { AccessTokenModule } from '@/infrastructure/auth/access-token.module.js';
import { FirebaseModule } from '@/infrastructure/firebase/firebase.module.js';
import { PersistenceModule } from '@/infrastructure/persistence/persistence.module.js';
import { PrismaModule } from '@/infrastructure/persistence/prisma.module.js';
import { TimeModule } from '@/infrastructure/time/time.module.js';
import { AccessEventsModule } from '@/presentation/access-events/access-events.module.js';
import { AuditModule } from '@/presentation/audit/audit.module.js';
import { AuthModule } from '@/presentation/auth/auth.module.js';
import { HealthModule } from '@/presentation/health/health.module.js';
import { MeModule } from '@/presentation/me/me.module.js';
import { ProfilesModule } from '@/presentation/profiles/profiles.module.js';
import { UsersModule } from '@/presentation/users/users.module.js';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

/** Raiz da aplicação; cada contexto entra aqui com o seu módulo de apresentação. */
@Module({
    imports: [
        ConfigModule.forRoot({ isGlobal: true, validate: config => parseEnv(config) }),
        PrismaModule,
        PersistenceModule,
        TimeModule,
        FirebaseModule,
        AccessTokenModule,
        AuthModule,
        HealthModule,
        MeModule,
        ProfilesModule,
        UsersModule,
        AuditModule,
        AccessEventsModule,
    ],
})
export class AppModule {}
