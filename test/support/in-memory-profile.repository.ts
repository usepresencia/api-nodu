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

const inWorkspace = (workspaceId: string) => (profile: Profile) =>
    profile.workspaceId === workspaceId;

/** Erro de programação, igual ao do repositório Prisma: o perfil a gravar não é da empresa informada. */
function assertSameWorkspace(workspaceId: string, profile: Profile): void {
    if (profile.workspaceId !== workspaceId) {
        throw new Error('O perfil não pertence à empresa informada.');
    }
}

/** Como `assertSameWorkspace`, mas rejeita a promessa (os métodos do repositório são assíncronos). */
function rejectOtherWorkspace(workspaceId: string, profile: Profile): Promise<never> | null {
    return profile.workspaceId === workspaceId
        ? null
        : Promise.reject(new Error('O perfil não pertence à empresa informada.'));
}

/** Guarda cópias dos perfis num mapa, com a mesma semântica do repositório Prisma (separado por empresa). */
export class InMemoryProfileRepository implements IProfileRepository {
    readonly rows = new Map<string, Profile>();

    private ofWorkspace(workspaceId: string): Profile[] {
        return [...this.rows.values()].filter(inWorkspace(workspaceId));
    }

    findByAuthSub(workspaceId: string, authSub: string): Promise<Profile | null> {
        const found = this.ofWorkspace(workspaceId).find(p => p.authSub === authSub);
        return Promise.resolve(found ? Profile.rehydrate(found.toProps()) : null);
    }

    findByEmail(workspaceId: string, email: string): Promise<Profile | null> {
        const found = this.ofWorkspace(workspaceId).find(p => p.email === email);
        return Promise.resolve(found ? Profile.rehydrate(found.toProps()) : null);
    }

    findById(workspaceId: string, id: string): Promise<Profile | null> {
        const found = this.rows.get(id);
        return Promise.resolve(
            found && found.workspaceId === workspaceId ? Profile.rehydrate(found.toProps()) : null,
        );
    }

    async createIfAbsent(workspaceId: string, profile: Profile): Promise<Profile> {
        assertSameWorkspace(workspaceId, profile);
        if (profile.authSub === null)
            throw new Error('createIfAbsent exige um perfil com authSub.');
        const existing = await this.findByAuthSub(workspaceId, profile.authSub);
        if (existing) return existing;
        this.rows.set(profile.id, Profile.rehydrate(profile.toProps()));
        return Profile.rehydrate(profile.toProps());
    }

    insert(workspaceId: string, profile: Profile): Promise<void> {
        const other = rejectOtherWorkspace(workspaceId, profile);
        if (other) return other;
        const mine = this.ofWorkspace(workspaceId);
        if (mine.some(p => p.email === profile.email)) {
            return Promise.reject(emailInUse());
        }
        if (profile.firebaseUid && mine.some(p => p.firebaseUid === profile.firebaseUid)) {
            return Promise.reject(firebaseUidInUse());
        }
        this.rows.set(profile.id, Profile.rehydrate(profile.toProps()));
        profile.markPersisted();
        return Promise.resolve();
    }

    list(workspaceId: string, filter: { archived: boolean }): Promise<Profile[]> {
        const found = this.ofWorkspace(workspaceId)
            .filter(p => (p.archivedAt !== null) === filter.archived)
            .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
        return Promise.resolve(found.map(p => Profile.rehydrate(p.toProps())));
    }

    countActive(workspaceId: string): Promise<number> {
        return Promise.resolve(
            this.ofWorkspace(workspaceId).filter(p => p.archivedAt === null && p.active).length,
        );
    }

    save(workspaceId: string, profile: Profile): Promise<void> {
        const other = rejectOtherWorkspace(workspaceId, profile);
        if (other) return other;
        const stored = this.rows.get(profile.id);
        if (stored && stored.workspaceId !== workspaceId) {
            return Promise.reject(
                new DomainError(ErrorCode.CONFLICT, 'Perfil alterado depois de lido'),
            );
        }
        if (stored && stored.updatedAt.getTime() !== profile.persistedUpdatedAt.getTime()) {
            return Promise.reject(
                new DomainError(ErrorCode.CONFLICT, 'Perfil alterado depois de lido'),
            );
        }
        this.rows.set(profile.id, Profile.rehydrate(profile.toProps()));
        profile.markPersisted();
        return Promise.resolve();
    }

    findNames(
        workspaceId: string,
        ids: readonly string[],
    ): Promise<{ id: string; name: string }[]> {
        return Promise.resolve(
            ids.flatMap(id => {
                const found = this.rows.get(id);
                return found && found.workspaceId === workspaceId ? [{ id, name: found.name }] : [];
            }),
        );
    }
}
