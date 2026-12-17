/**
 * Contrato de persistência das versões dos assuntos versionados. Todo método recebe a empresa
 * (`workspaceId`) como primeiro argumento e só enxerga as versões dela.
 *
 * @module version.repository.interface
 * @author presencia.com.br
 */
import type { VersionRecord } from '@/domain/versions/version.js';

/** Token de injeção do `IVersionRepository`. */
export const VERSION_REPOSITORY = Symbol('IVersionRepository');

/** Histórico somente inserção das versões, por assunto (`config:brand`, `product:visao`...). */
export interface IVersionRepository {
    /** Número da última versão gravada do assunto; 0 (o padrão) se não há nenhuma. */
    latest(workspaceId: string, subject: string): Promise<number>;
    /** Acrescenta uma versão ao assunto; a mesma versão do mesmo assunto não é aceita duas vezes. */
    append(workspaceId: string, subject: string, record: VersionRecord): Promise<void>;
    /** Versões gravadas do assunto, da mais nova para a mais antiga. */
    list(workspaceId: string, subject: string): Promise<VersionRecord[]>;
    /** A versão `version` do assunto; nulo se não foi gravada. */
    find(workspaceId: string, subject: string, version: number): Promise<VersionRecord | null>;
}
