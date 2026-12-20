/**
 * Chaves de configuração em memória para os testes unitários.
 *
 * @module in-memory-setting.repository
 * @author presencia.com.br
 */
import type {
    ISettingRepository,
    SettingRow,
} from '@/domain/repositories/setting.repository.interface.js';
import type { SettingKey } from '@/domain/settings/setting-key.js';
import { randomUUID } from 'node:crypto';

/** Linhas por empresa e chave; o id nasce na primeira gravação e não muda. */
export class InMemorySettingRepository implements ISettingRepository {
    private rows = new Map<string, { id: string; row: SettingRow }>();

    find(workspaceId: string, key: SettingKey): Promise<SettingRow | null> {
        const stored = this.rows.get(`${workspaceId}|${key}`);
        return Promise.resolve(stored ? { ...stored.row } : null);
    }

    upsert(workspaceId: string, row: SettingRow): Promise<string> {
        const id = this.rows.get(`${workspaceId}|${row.key}`)?.id ?? randomUUID();
        this.rows.set(`${workspaceId}|${row.key}`, { id, row: { ...row } });
        return Promise.resolve(id);
    }
}
