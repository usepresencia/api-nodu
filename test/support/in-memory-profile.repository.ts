/**
 * Repositório de perfis em memória para os testes unitários dos casos de uso.
 *
 * @module in-memory-profile.repository
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import type { IProfileRepository } from '@/domain/repositories/profile.repository.interface.js';

/** Guarda cópias dos perfis num mapa, com a mesma semântica do repositório Prisma. */
export class InMemoryProfileRepository implements IProfileRepository {
    readonly rows = new Map<string, Profile>();

    findByAuthSub(authSub: string): Promise<Profile | null> {
        const found = [...this.rows.values()].find(p => p.authSub === authSub);
        return Promise.resolve(found ? Profile.restore(found.toProps()) : null);
    }

    findByEmail(email: string): Promise<Profile | null> {
        const found = [...this.rows.values()].find(p => p.email === email);
        return Promise.resolve(found ? Profile.restore(found.toProps()) : null);
    }

    findById(id: string): Promise<Profile | null> {
        const found = this.rows.get(id);
        return Promise.resolve(found ? Profile.restore(found.toProps()) : null);
    }

    async createIfAbsent(profile: Profile): Promise<Profile> {
        if (profile.authSub === null)
            throw new Error('createIfAbsent exige um perfil com authSub.');
        const existing = await this.findByAuthSub(profile.authSub);
        if (existing) return existing;
        this.rows.set(profile.id, Profile.restore(profile.toProps()));
        return Profile.restore(profile.toProps());
    }

    save(profile: Profile): Promise<void> {
        const stored = this.rows.get(profile.id);
        if (stored && stored.updatedAt.getTime() !== profile.persistedUpdatedAt.getTime()) {
            return Promise.reject(
                new DomainError(ErrorCode.CONFLICT, 'Perfil alterado depois de lido'),
            );
        }
        this.rows.set(profile.id, Profile.restore(profile.toProps()));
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
