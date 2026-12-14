/**
 * Contrato de persistência dos perfis.
 *
 * @module profile.repository.interface
 * @author presencia.com.br
 */
import type { Profile } from '@/domain/profiles/profile.entity.js';

/** Token de injeção do `IProfileRepository`. */
export const PROFILE_REPOSITORY = Symbol('IProfileRepository');

/** Persistência dos perfis da equipe. */
export interface IProfileRepository {
    /** Perfil pelo `sub` do login central, ou nulo. */
    findByAuthSub(authSub: string): Promise<Profile | null>;
    /** Perfil pelo e-mail (minúsculo), ou nulo. */
    findByEmail(email: string): Promise<Profile | null>;
    /** Perfil pelo id da NODU, ou nulo. */
    findById(id: string): Promise<Profile | null>;
    /** Grava o perfil se ainda não existe um com o mesmo `sub` e devolve o que ficou gravado. */
    createIfAbsent(profile: Profile): Promise<Profile>;
    /**
     * Grava as alterações de um perfil existente.
     *
     * @throws DomainError `CONFLICT` se o perfil mudou no banco depois de lido
     */
    save(profile: Profile): Promise<void>;
    /**
     * Grava um perfil novo (pré-cadastro).
     *
     * @throws DomainError `CONFLICT` se o e-mail já pertence a outro perfil
     */
    insert(profile: Profile): Promise<void>;
    /** Perfis arquivados ou não, ordenados por nome. */
    list(filter: { archived: boolean }): Promise<Profile[]>;
    /** Quantos perfis não arquivados estão ativos. */
    countActive(): Promise<number>;
    /** Só id e nome dos perfis pedidos. */
    findNames(ids: readonly string[]): Promise<{ id: string; name: string }[]>;
}
