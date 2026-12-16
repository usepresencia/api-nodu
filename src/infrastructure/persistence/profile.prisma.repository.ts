/**
 * Repositório de perfis sobre o Prisma.
 *
 * @module profile.prisma.repository
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { emailInUse, firebaseUidInUse } from '@/domain/profiles/profile.errors.js';
import type { IProfileRepository } from '@/domain/repositories/profile.repository.interface.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { toDomain, toPersistence } from '@/infrastructure/persistence/profile.prisma.mapper.js';
import { violatedUniqueFields } from '@/infrastructure/persistence/unique-violation.js';
import { Prisma } from '@prisma/client';

const concurrentChange = () =>
    new DomainError(
        ErrorCode.CONFLICT,
        'Este perfil foi alterado por outra pessoa. Recarregue a página e tente novamente.',
    );

/** Erro de programação: o perfil a gravar não é da empresa informada. */
function assertSameWorkspace(workspaceId: string, profile: Profile): void {
    if (profile.workspaceId !== workspaceId) {
        throw new Error('O perfil não pertence à empresa informada.');
    }
}

/** E-mail ou conta já usados por outro perfil viram `CONFLICT`; o resto sobe como veio. */
function uniqueViolation(error: unknown): unknown {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const fields = violatedUniqueFields(error.meta);
        if (fields.some(field => field.includes('firebase_uid'))) return firebaseUidInUse();
        if (fields.some(field => field.includes('email'))) return emailInUse();
        // Índice que não conhecemos (ou formato novo do adaptador): erro inesperado, vira 500.
    }
    return error;
}

/**
 * Implementação Prisma do `IProfileRepository`; recebe o cliente ou o cliente de uma transação.
 *
 * Depois de gravar, o perfil passa a tratar o estado novo como o gravado (`markPersisted`). Fora de
 * transação isso vale na hora; numa transação o repositório só anota o perfil em `written`, e
 * quem abriu a transação o marca depois do commit (um desfazer não deixa o perfil com um
 * estado que o banco não tem).
 */
export class ProfilePrismaRepository implements IProfileRepository {
    constructor(
        private readonly prisma: Prisma.TransactionClient | PrismaService,
        private readonly written?: Profile[],
    ) {}

    private wasWritten(profile: Profile): void {
        if (this.written) this.written.push(profile);
        else profile.markPersisted();
    }

    async findByAuthSub(workspaceId: string, authSub: string): Promise<Profile | null> {
        const row = await this.prisma.profile.findUnique({
            where: { workspaceId_authSub: { workspaceId, authSub } },
        });
        return row ? toDomain(row) : null;
    }

    async findByEmail(workspaceId: string, email: string): Promise<Profile | null> {
        const row = await this.prisma.profile.findUnique({
            where: { workspaceId_email: { workspaceId, email } },
        });
        return row ? toDomain(row) : null;
    }

    async findById(workspaceId: string, id: string): Promise<Profile | null> {
        const row = await this.prisma.profile.findFirst({ where: { id, workspaceId } });
        return row ? toDomain(row) : null;
    }

    async createIfAbsent(workspaceId: string, profile: Profile): Promise<Profile> {
        const authSub = profile.authSub;
        if (authSub === null) throw new Error('createIfAbsent exige um perfil com authSub.');
        assertSameWorkspace(workspaceId, profile);
        // `skipDuplicates` vira ON CONFLICT DO NOTHING: sem erro, a transação não é abortada pelo banco.
        await this.prisma.profile.createMany({
            data: [
                {
                    ...toPersistence(profile),
                    createdAt: profile.createdAt,
                    updatedAt: profile.updatedAt,
                },
            ],
            skipDuplicates: true,
        });
        const stored = await this.findByAuthSub(workspaceId, authSub);
        if (!stored) throw emailInUse();
        return stored;
    }

    async insert(workspaceId: string, profile: Profile): Promise<void> {
        assertSameWorkspace(workspaceId, profile);
        try {
            await this.prisma.profile.create({
                data: {
                    ...toPersistence(profile),
                    createdAt: profile.createdAt,
                    updatedAt: profile.updatedAt,
                },
            });
            this.wasWritten(profile);
        } catch (error) {
            throw uniqueViolation(error);
        }
    }

    async list(workspaceId: string, filter: { archived: boolean }): Promise<Profile[]> {
        const rows = await this.prisma.profile.findMany({
            where: { workspaceId, archivedAt: filter.archived ? { not: null } : null },
            orderBy: [{ name: 'asc' }, { id: 'asc' }],
        });
        return rows.map(toDomain);
    }

    countActive(workspaceId: string): Promise<number> {
        return this.prisma.profile.count({
            where: { workspaceId, archivedAt: null, active: true },
        });
    }

    async save(workspaceId: string, profile: Profile): Promise<void> {
        assertSameWorkspace(workspaceId, profile);
        const { id, ...data } = toPersistence(profile);
        const { count } = await this.prisma.profile
            .updateMany({
                where: { id, workspaceId, updatedAt: profile.persistedUpdatedAt },
                data: { ...data, updatedAt: profile.updatedAt },
            })
            .catch((error: unknown) => {
                throw uniqueViolation(error);
            });
        if (count === 0) throw concurrentChange();
        this.wasWritten(profile);
    }

    async findNames(
        workspaceId: string,
        ids: readonly string[],
    ): Promise<{ id: string; name: string }[]> {
        return this.prisma.profile.findMany({
            where: { workspaceId, id: { in: [...ids] } },
            select: { id: true, name: true },
            orderBy: { name: 'asc' },
        });
    }
}
