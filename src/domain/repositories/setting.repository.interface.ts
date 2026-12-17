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

/** Valor gravado de uma chave; sem linha ou com `value` nulo, a chave segue o padrão. */
export type SettingRow = {
    key: SettingKey;
    value: unknown;
    version: number;
    updatedAt: Date;
    updatedBy: string;
};

/** Persistência das chaves de configuração, separadas por empresa. */
export interface ISettingRepository {
    /** Linha da chave na empresa, ou nulo se ela nunca foi gravada. */
    find(workspaceId: string, key: SettingKey): Promise<SettingRow | null>;
    /** Grava o valor da chave (nulo volta ao padrão), criando a linha se ainda não existe; devolve o id da linha. */
    upsert(workspaceId: string, row: SettingRow): Promise<string>;
}
