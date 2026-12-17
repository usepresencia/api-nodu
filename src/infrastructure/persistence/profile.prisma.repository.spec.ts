/**
 * Testes da classificação das violações de unicidade do repositório de perfis.
 *
 * @module profile.prisma.repository.spec
 * @author presencia.com.br
 */
import type { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { ProfilePrismaRepository } from '@/infrastructure/persistence/profile.prisma.repository.js';
import { Prisma } from '@prisma/client';
import { WS } from '@test/support/workspaces.js';
import { aProfile } from '../../../test/support/profile-builder.js';

const now = new Date('2026-12-14T12:00:00.000Z');
const profile = () =>
    aProfile({
        authSub: null,
        id: 'p1',
        workspaceId: WS,
        email: 'a@x.com',
        name: 'Ana',
        roles: [],
        now,
    });

const repoFailingWith = (error: Error) =>
    new ProfilePrismaRepository({
        profile: { create: () => Promise.reject(error) },
    } as unknown as PrismaService);

const p2002 = (index?: string) =>
    new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
        meta: index ? { driverAdapterError: { cause: { constraint: { index } } } } : {},
    });

describe('ProfilePrismaRepository.insert: violação de unicidade', () => {
    it('índice do e-mail responde e-mail já em uso', async () => {
        await expect(
            repoFailingWith(p2002('profiles_workspace_id_email_key')).insert(WS, profile()),
        ).rejects.toMatchObject({
            code: 'CONFLICT',
            message: 'Já existe um perfil com este e-mail. Fale com o responsável pelo acesso.',
        });
    });

    it('índice desconhecido ou ausente sobe o erro original, sem virar e-mail em uso', async () => {
        for (const error of [p2002('profiles_workspace_id_auth_sub_key'), p2002()]) {
            await expect(repoFailingWith(error).insert(WS, profile())).rejects.toBe(error);
        }
    });
});

describe('ProfilePrismaRepository.save: violação de unicidade', () => {
    const repoSavingWith = (error: Error) =>
        new ProfilePrismaRepository({
            profile: { updateMany: () => Promise.reject(error) },
        } as unknown as PrismaService);

    it('índice do e-mail responde e-mail já em uso', async () => {
        await expect(
            repoSavingWith(p2002('profiles_workspace_id_email_key')).save(WS, profile()),
        ).rejects.toMatchObject({
            code: 'CONFLICT',
            message: 'Já existe um perfil com este e-mail. Fale com o responsável pelo acesso.',
        });
    });

    it('índice desconhecido sobe o erro original', async () => {
        const error = p2002('profiles_workspace_id_auth_sub_key');
        await expect(repoSavingWith(error).save(WS, profile())).rejects.toBe(error);
    });
});
