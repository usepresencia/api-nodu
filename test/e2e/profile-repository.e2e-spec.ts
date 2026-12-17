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
import { OTHER_WS, WS } from '@test/support/workspaces.js';
import { randomUUID } from 'node:crypto';
import { resetDatabase } from './support/database.js';

const now = new Date('2026-12-14T12:00:00.000Z');
const newProfile = (authSub: string, name = 'Ana', id = randomUUID()) =>
    Profile.create({
        id,
        workspaceId: WS,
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
            repo.createIfAbsent(WS, newProfile('sub-1')),
            repo.createIfAbsent(WS, newProfile('sub-1')),
        ]);
        expect(a.id).toBe(b.id);
        expect(await prisma.profile.count({ where: { workspaceId: WS, authSub: 'sub-1' } })).toBe(
            1,
        );
    });

    it('encontra por sub e por id e grava alterações', async () => {
        const created = await repo.createIfAbsent(WS, newProfile('sub-2'));
        created.rename('Ana Paula', now);
        await repo.save(WS, created);

        expect((await repo.findByAuthSub(WS, 'sub-2'))?.name).toBe('Ana Paula');
        expect((await repo.findById(WS, created.id))?.authSub).toBe('sub-2');
        expect(await repo.findByAuthSub(WS, 'outro')).toBeNull();
    });

    it('não sobrescreve alteração feita por outra pessoa depois da leitura', async () => {
        const created = await repo.createIfAbsent(WS, newProfile('sub-5'));
        const first = (await repo.findById(WS, created.id))!;
        const second = (await repo.findById(WS, created.id))!;

        first.rename('Primeira', new Date('2026-12-15T10:00:00.000Z'));
        await repo.save(WS, first);
        second.rename('Segunda', new Date('2026-12-15T11:00:00.000Z'));

        await expect(repo.save(WS, second)).rejects.toMatchObject({ code: 'CONFLICT' });
        expect((await repo.findById(WS, created.id))?.name).toBe('Primeira');
    });

    it('RF-012: devolve só id e nome dos ids pedidos', async () => {
        const ana = await repo.createIfAbsent(WS, newProfile('sub-3', 'Ana'));
        await repo.createIfAbsent(WS, newProfile('sub-4', 'Bia'));

        expect(await repo.findNames(WS, [ana.id])).toEqual([{ id: ana.id, name: 'Ana' }]);
    });

    it('RF-008: insere o pré-cadastro e o mesmo e-mail responde CONFLICT, mesmo arquivado', async () => {
        const pre = (id: string, email: string, name: string) =>
            Profile.preRegister({
                id,
                workspaceId: WS,
                email,
                name,
                roles: ['sales'],
                firebaseUid: `fb-${id}`,
                now,
            });
        const ana = pre(randomUUID(), 'ana@x.com', 'Ana');
        await repo.insert(WS, ana);
        expect((await repo.findByEmail(WS, 'ana@x.com'))?.authSub).toBeNull();

        ana.archive(now);
        await repo.save(WS, ana);
        await expect(
            repo.insert(WS, pre(randomUUID(), 'ana@x.com', 'Outra')),
        ).rejects.toMatchObject({
            code: 'CONFLICT',
            message: 'Já existe um perfil com este e-mail. Fale com o responsável pelo acesso.',
        });
    });

    it('RF-010: lista por nome conforme o arquivamento e conta os ativos', async () => {
        const pre = (email: string, name: string) =>
            Profile.preRegister({
                id: randomUUID(),
                workspaceId: WS,
                email,
                name,
                roles: [],
                firebaseUid: `fb-${email}`,
                now,
            });
        const zeca = pre('z@x.com', 'Zeca');
        const bia = pre('b@x.com', 'Bia');
        const ana = pre('a@x.com', 'Ana');
        for (const p of [zeca, bia, ana]) await repo.insert(WS, p);
        ana.archive(now);
        await repo.save(WS, ana);

        expect((await repo.list(WS, { archived: false })).map(p => p.name)).toEqual([
            'Bia',
            'Zeca',
        ]);
        expect((await repo.list(WS, { archived: true })).map(p => p.name)).toEqual(['Ana']);
        expect(await repo.countActive(WS)).toBe(2);
    });

    it('createIfAbsent recusa perfil sem authSub', async () => {
        const pre = Profile.preRegister({
            id: randomUUID(),
            workspaceId: WS,
            email: 'pre@x.com',
            name: 'Pré',
            roles: [],
            firebaseUid: 'fb-pre',
            now,
        });
        await expect(repo.createIfAbsent(WS, pre)).rejects.toThrow('createIfAbsent exige');
    });

    it('conta do login central já ligada a outro perfil responde CONFLICT sem falar de e-mail', async () => {
        const pre = (email: string) =>
            Profile.preRegister({
                id: randomUUID(),
                workspaceId: WS,
                email,
                name: 'Pessoa',
                roles: [],
                firebaseUid: 'fb-repetido',
                now,
            });
        await repo.insert(WS, pre('um@x.com'));
        await expect(repo.insert(WS, pre('dois@x.com'))).rejects.toMatchObject({
            code: 'CONFLICT',
            message:
                'Esta conta do login central já está ligada a outra pessoa. Fale com o responsável pelo acesso.',
        });
    });

    it('grava de novo o mesmo perfil lido, sem CONFLICT, depois de renovar o estado gravado', async () => {
        const created = await repo.createIfAbsent(WS, newProfile('sub-6'));
        const profile = (await repo.findById(WS, created.id))!;
        profile.rename('Primeira', new Date('2026-12-15T10:00:00.000Z'));
        await repo.save(WS, profile);
        profile.rename('Segunda', new Date('2026-12-15T11:00:00.000Z'));
        await repo.save(WS, profile);
        expect((await repo.findById(WS, created.id))?.name).toBe('Segunda');
    });

    it.each(['insert', 'save', 'createIfAbsent'] as const)(
        '%s com perfil de outra empresa lança erro de programação e não grava',
        async method => {
            await expect(repo[method](OTHER_WS, newProfile('sub-x'))).rejects.toThrow(
                new Error('O perfil não pertence à empresa informada.'),
            );
            expect(await prisma.profile.count()).toBe(0);
        },
    );
});
