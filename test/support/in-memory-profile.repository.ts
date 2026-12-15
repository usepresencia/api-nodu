/**
 * Repositório de perfis em memória para os testes unitários dos casos de uso.
 *
 * @module in-memory-profile.repository
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import { emailInUse, firebaseUidInUse } from '@/domain/profiles/profile.errors.js';
import type { IProfileRepository } from '@/domain/repositories/profile.repository.interface.js';

/** Guarda cópias dos perfis num mapa, com a mesma semântica do repositório Prisma. */
export class InMemoryProfileRepository implements IProfileRepository {
    readonly rows = new Map<string, Profile>();

    findByAuthSub(authSub: string): Promise<Profile | null> {
        const found = [...this.rows.values()].find(p => p.authSub === authSub);
        return Promise.resolve(found ? Profile.rehydrate(found.toProps()) : null);
    }

    findByEmail(email: string): Promise<Profile | null> {
        const found = [...this.rows.values()].find(p => p.email === email);
        return Promise.resolve(found ? Profile.rehydrate(found.toProps()) : null);
    }

    findById(id: string): Promise<Profile | null> {
        const found = this.rows.get(id);
        return Promise.resolve(found ? Profile.rehydrate(found.toProps()) : null);
    }

    async createIfAbsent(profile: Profile): Promise<Profile> {
        if (profile.authSub === null)
            throw new Error('createIfAbsent exige um perfil com authSub.');
        const existing = await this.findByAuthSub(profile.authSub);
        if (existing) return existing;
        this.rows.set(profile.id, Profile.rehydrate(profile.toProps()));
        return Profile.rehydrate(profile.toProps());
    }

    insert(profile: Profile): Promise<void> {
        if ([...this.rows.values()].some(p => p.email === profile.email)) {
            return Promise.reject(emailInUse());
        }
        if (
            profile.firebaseUid &&
            [...this.rows.values()].some(p => p.firebaseUid === profile.firebaseUid)
        ) {
            return Promise.reject(firebaseUidInUse());
        }
        this.rows.set(profile.id, Profile.rehydrate(profile.toProps()));
        profile.markPersisted();
        return Promise.resolve();
    }

    list(filter: { archived: boolean }): Promise<Profile[]> {
        const found = [...this.rows.values()]
            .filter(p => (p.archivedAt !== null) === filter.archived)
            .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
        return Promise.resolve(found.map(p => Profile.rehydrate(p.toProps())));
    }

    countActive(): Promise<number> {
        return Promise.resolve(
            [...this.rows.values()].filter(p => p.archivedAt === null && p.active).length,
        );
    }

    save(profile: Profile): Promise<void> {
        const stored = this.rows.get(profile.id);
        if (stored && stored.updatedAt.getTime() !== profile.persistedUpdatedAt.getTime()) {
            return Promise.reject(
                new DomainError(ErrorCode.CONFLICT, 'Perfil alterado depois de lido'),
            );
        }
        this.rows.set(profile.id, Profile.rehydrate(profile.toProps()));
        profile.markPersisted();
        return Promise.resolve();
    }

    findNames(ids: readonly string[]): Promise<{ id: string; name: string }[]> {
        return Promise.resolve(
            ids.flatMap(id => {
                const found = this.rows.get(id);
                return found ? [{ id, name: found.name }] : [];
            }),
        );
    }
}
