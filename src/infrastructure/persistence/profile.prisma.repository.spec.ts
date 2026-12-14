/**
 * Testes do repositório de perfis com um cliente Prisma falso.
 *
 * @module profile.prisma.repository.spec
 * @author presencia.com.br
 */
import { Profile } from '@/domain/profiles/profile.entity.js';
import type { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { toPersistence } from '@/infrastructure/persistence/profile.prisma.mapper.js';
import { ProfilePrismaRepository } from '@/infrastructure/persistence/profile.prisma.repository.js';
import { Prisma } from '@prisma/client';

const now = new Date('2026-12-14T12:00:00.000Z');
const profile = Profile.create({
    id: '6f1c2d3e-4a5b-4c6d-8e7f-901a2b3c4d5e',
    authSub: 's1',
    firebaseUid: null,
    email: 'ana@x.com',
    name: 'Ana',
    roles: [],
    now,
});
const row = { ...toPersistence(profile), createdAt: now, updatedAt: now };
const duplicated = new Prisma.PrismaClientKnownRequestError('duplicado', {
    code: 'P2002',
    clientVersion: 'test',
});

function repositoryWith(profileDelegate: Record<string, unknown>) {
    return new ProfilePrismaRepository({ profile: profileDelegate } as unknown as PrismaService);
}

describe('ProfilePrismaRepository.createIfAbsent', () => {
    it('relê o perfil quando a criação concorrente esbarra na chave única', async () => {
        const findUnique = vi.fn().mockResolvedValue(row);
        const repo = repositoryWith({ upsert: vi.fn().mockRejectedValue(duplicated), findUnique });

        const created = await repo.createIfAbsent(profile);

        expect(created.id).toBe(profile.id);
        expect(findUnique).toHaveBeenCalledWith({ where: { authSub: 's1' } });
    });

    it('responde CONFLICT quando a chave única que esbarrou é o e-mail de outro perfil', async () => {
        const repo = repositoryWith({
            upsert: vi.fn().mockRejectedValue(duplicated),
            findUnique: vi.fn().mockResolvedValue(null),
        });
        await expect(repo.createIfAbsent(profile)).rejects.toMatchObject({ code: 'CONFLICT' });
    });

    it('repassa outros erros do banco', async () => {
        const repo = repositoryWith({
            upsert: vi.fn().mockRejectedValue(new Error('conexão perdida')),
            findUnique: vi.fn(),
        });
        await expect(repo.createIfAbsent(profile)).rejects.toThrow('conexão perdida');
    });
});
