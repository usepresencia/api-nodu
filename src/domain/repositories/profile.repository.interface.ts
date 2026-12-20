/**
 * Contrato de persistência dos perfis. Todo método recebe a empresa (`workspaceId`) como primeiro
 * argumento e só enxerga os perfis dela.
 *
 * @module profile.repository.interface
 * @author presencia.com.br
 */
import type { Profile } from '@/domain/profiles/profile.entity.js';

/** Token de injeção do `IProfileRepository`. */
export const PROFILE_REPOSITORY = Symbol('IProfileRepository');

/** Persistência dos perfis da equipe, separados por empresa. */
export interface IProfileRepository {
    /** Perfil da empresa pelo `sub` do login central, ou nulo. */
    findByAuthSub(workspaceId: string, authSub: string): Promise<Profile | null>;
    /** Perfil da empresa pelo e-mail (minúsculo), ou nulo. */
    findByEmail(workspaceId: string, email: string): Promise<Profile | null>;
    /** Perfil da empresa pelo id da NODU, ou nulo (inclusive se o id é de outra empresa). */
    findById(workspaceId: string, id: string): Promise<Profile | null>;
    /** Grava o perfil se a empresa ainda não tem um com o mesmo `sub` e devolve o que ficou gravado. */
    createIfAbsent(workspaceId: string, profile: Profile): Promise<Profile>;
    /**
     * Grava as alterações de um perfil existente da empresa.
     *
     * @throws DomainError `CONFLICT` se o perfil mudou no banco depois de lido (ou não é da empresa)
     */
    save(workspaceId: string, profile: Profile): Promise<void>;
    /**
     * Grava um perfil novo (pré-cadastro) na empresa.
     *
     * @throws DomainError `CONFLICT` se o e-mail já pertence a outro perfil da empresa
     */
    insert(workspaceId: string, profile: Profile): Promise<void>;
    /** Perfis da empresa, arquivados ou não, ordenados por nome. */
    list(workspaceId: string, filter: { archived: boolean }): Promise<Profile[]>;
    /** Quantos perfis não arquivados da empresa estão ativos. */
    countActive(workspaceId: string): Promise<number>;
    /** Só id e nome dos perfis pedidos que são da empresa. */
    findNames(workspaceId: string, ids: readonly string[]): Promise<{ id: string; name: string }[]>;
}
