/**
 * Repositório de perfis sobre o Prisma.
 *
 * @module profile.prisma.repository
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { emailInUse } from '@/domain/profiles/profile.errors.js';
import type { IProfileRepository } from '@/domain/repositories/profile.repository.interface.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { toDomain, toPersistence } from '@/infrastructure/persistence/profile.prisma.mapper.js';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

const concurrentChange = () =>
    new DomainError(
        ErrorCode.CONFLICT,
        'Este perfil foi alterado por outra pessoa. Recarregue a página e tente novamente.',
    );

const isUniqueViolation = (error: unknown) =>
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/** Implementação Prisma do `IProfileRepository`. */
@Injectable()
export class ProfilePrismaRepository implements IProfileRepository {
    constructor(private readonly prisma: PrismaService) {}

    async findByAuthSub(authSub: string): Promise<Profile | null> {
        const row = await this.prisma.profile.findUnique({ where: { authSub } });
        return row ? toDomain(row) : null;
    }

    async findByEmail(email: string): Promise<Profile | null> {
        const row = await this.prisma.profile.findUnique({ where: { email } });
        return row ? toDomain(row) : null;
    }

    async findById(id: string): Promise<Profile | null> {
        const row = await this.prisma.profile.findUnique({ where: { id } });
        return row ? toDomain(row) : null;
    }

    async createIfAbsent(profile: Profile): Promise<Profile> {
        const authSub = profile.authSub;
        if (authSub === null) throw new Error('createIfAbsent exige um perfil com authSub.');
        const data = toPersistence(profile);
        try {
            const row = await this.prisma.profile.upsert({
                where: { authSub },
                create: { ...data, createdAt: profile.createdAt, updatedAt: profile.updatedAt },
                update: {},
            });
            return toDomain(row);
        } catch (error) {
            if (!isUniqueViolation(error)) throw error;
            const existing = await this.findByAuthSub(authSub);
            if (!existing) throw emailInUse();
            return existing;
        }
    }

    async save(profile: Profile): Promise<void> {
        const { id, ...data } = toPersistence(profile);
        const { count } = await this.prisma.profile.updateMany({
            where: { id, updatedAt: profile.persistedUpdatedAt },
            data: { ...data, updatedAt: profile.updatedAt },
        });
        if (count === 0) throw concurrentChange();
    }

    async findNames(ids: readonly string[]): Promise<{ id: string; name: string }[]> {
        return this.prisma.profile.findMany({
            where: { id: { in: [...ids] } },
            select: { id: true, name: true },
            orderBy: { name: 'asc' },
        });
    }
}
