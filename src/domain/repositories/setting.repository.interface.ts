/**
 * Contrato de persistência das chaves de configuração. Todo método recebe a empresa
 * (`workspaceId`) como primeiro argumento e só enxerga as chaves dela.
 *
 * @module setting.repository.interface
 * @author presencia.com.br
 */
import type { SettingKey } from '@/domain/settings/setting-key.js';

/** Token de injeção do `ISettingRepository`. */
export const SETTING_REPOSITORY = Symbol('ISettingRepository');

/** Valor gravado de uma chave; a ausência da linha significa "valor padrão". */
export type SettingRow = {
    key: SettingKey;
    value: unknown;
    version: number;
    updatedAt: Date;
    updatedBy: string;
};

/** Persistência das chaves de configuração, separadas por empresa. */
export interface ISettingRepository {
    /** Valor gravado da chave na empresa, ou nulo se ela segue o padrão. */
    find(workspaceId: string, key: SettingKey): Promise<SettingRow | null>;
    /** Grava o valor da chave, criando a linha se ainda não existe. */
    upsert(workspaceId: string, row: SettingRow): Promise<void>;
    /** Apaga o valor gravado: a chave volta a seguir o padrão. */
    delete(workspaceId: string, key: SettingKey): Promise<void>;
}
