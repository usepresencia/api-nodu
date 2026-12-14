/**
 * Teste e2e dos membros do produto NODU gravados no Firestore para a tela de produtos.
 *
 * @module product-membership.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { configureApp } from '@/app.setup.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { clearEmulators } from '@test/e2e/support/firebase-emulator.js';
import { emulatorFirestore } from '@test/e2e/support/firestore.js';
import request from 'supertest';
import { resetDatabase } from './support/database.js';
import { testIssuer } from './support/test-issuer.js';

const claims = (sub: string, email: string) => ({
    sub,
    firebase_uid: `fb-${sub}`,
    firebase_project: process.env.FIREBASE_PROJECT_ID,
    email,
    email_verified: true,
    name: 'Ana',
});

const workspace = () => emulatorFirestore().collection('workspaces').doc('agencia-teste');
const member = (uid: string) =>
    workspace().collection('products').doc('nodu').collection('members').doc(uid).get();

describe('Membros do produto NODU no Firestore', () => {
    let app: NestExpressApplication;
    let prisma: PrismaService;
    const me = (token: string) =>
        request(app.getHttpServer()).get('/api/v1/me').set('Authorization', `Bearer ${token}`);

    beforeAll(async () => {
        await clearEmulators();
        const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        app = moduleRef.createNestApplication<NestExpressApplication>();
        configureApp(app);
        await app.init();
        prisma = app.get(PrismaService);
    });

    beforeEach(async () => {
        await resetDatabase(prisma);
    });

    afterAll(async () => {
        await app.close();
    });

    it('registra o workspace da agência e o produto nodu no boot', async () => {
        expect((await workspace().get()).get('name')).toBe('Agência Teste');
        expect((await workspace().collection('products').doc('nodu').get()).exists).toBe(true);
    });

    it('o administrador inicial vira membro do produto com o papel admin', async () => {
        await me(testIssuer.sign(claims('admin', 'admin@presencia.com.br'))).expect(200);
        const doc = await member('fb-admin');
        expect(doc.exists).toBe(true);
        expect(doc.get('uid')).toBe('fb-admin');
        expect(doc.get('role')).toBe('admin');
    });

    it('pessoa sem papel não aparece como membro', async () => {
        await me(testIssuer.sign(claims('sem-papel', 'ana@presencia.com.br'))).expect(200);
        expect((await member('fb-sem-papel')).exists).toBe(false);
    });

    it('recusa token de outro projeto do Firebase', async () => {
        const other = { ...claims('outro', 'bia@presencia.com.br'), firebase_project: 'outro' };
        await me(testIssuer.sign(other)).expect(401);
    });
});
