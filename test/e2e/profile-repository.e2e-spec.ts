/**
 * Teste de integração do repositório de perfis com o PostgreSQL.
 *
 * @module profile-repository.e2e-spec
 * @author presencia.com.br
 */
import { AppModule } from '@/app.module.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import {
    type IProfileRepository,
    PROFILE_REPOSITORY,
} from '@/domain/repositories/profile.repository.interface.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Test, type TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { resetDatabase } from './support/database.js';

const now = new Date('2026-12-14T12:00:00.000Z');
const newProfile = (authSub: string, name = 'Ana', id = randomUUID()) =>
    Profile.create({
        id,
        authSub,
        firebaseUid: null,
        email: `${authSub}@presencia.com.br`,
        name,
        roles: [],
        now,
    });

describe('ProfilePrismaRepository', () => {
    let moduleRef: TestingModule;
    let repo: IProfileRepository;
    let prisma: PrismaService;

    beforeAll(async () => {
        moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        await moduleRef.init();
        repo = moduleRef.get<IProfileRepository>(PROFILE_REPOSITORY);
        prisma = moduleRef.get(PrismaService);
    });

    beforeEach(async () => {
        await resetDatabase(prisma);
    });

    afterAll(async () => {
        await moduleRef.close();
    });

    it('cria uma vez só quando dois primeiros acessos chegam juntos', async () => {
        const [a, b] = await Promise.all([
            repo.createIfAbsent(newProfile('sub-1')),
            repo.createIfAbsent(newProfile('sub-1')),
        ]);
        expect(a.id).toBe(b.id);
        expect(await prisma.profile.count({ where: { authSub: 'sub-1' } })).toBe(1);
    });

    it('encontra por sub e por id e grava alterações', async () => {
        const created = await repo.createIfAbsent(newProfile('sub-2'));
        created.rename('Ana Paula', now);
        await repo.save(created);

        expect((await repo.findByAuthSub('sub-2'))?.name).toBe('Ana Paula');
        expect((await repo.findById(created.id))?.authSub).toBe('sub-2');
        expect(await repo.findByAuthSub('outro')).toBeNull();
    });

    it('não sobrescreve alteração feita por outra pessoa depois da leitura', async () => {
        const created = await repo.createIfAbsent(newProfile('sub-5'));
        const first = (await repo.findById(created.id))!;
        const second = (await repo.findById(created.id))!;

        first.rename('Primeira', new Date('2026-12-15T10:00:00.000Z'));
        await repo.save(first);
        second.rename('Segunda', new Date('2026-12-15T11:00:00.000Z'));

        await expect(repo.save(second)).rejects.toMatchObject({ code: 'CONFLICT' });
        expect((await repo.findById(created.id))?.name).toBe('Primeira');
    });

    it('RF-012: devolve só id e nome dos ids pedidos', async () => {
        const ana = await repo.createIfAbsent(newProfile('sub-3', 'Ana'));
        await repo.createIfAbsent(newProfile('sub-4', 'Bia'));

        expect(await repo.findNames([ana.id])).toEqual([{ id: ana.id, name: 'Ana' }]);
    });
});
