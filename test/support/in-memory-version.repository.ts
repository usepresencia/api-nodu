/**
 * Histórico de versões em memória para os testes unitários.
 *
 * @module in-memory-version.repository
 * @author presencia.com.br
 */
import type { IVersionRepository } from '@/domain/repositories/version.repository.interface.js';
import { versionConflict } from '@/domain/versions/version.errors.js';
import type { VersionRecord } from '@/domain/versions/version.js';

/** Versões por empresa e assunto; recusa versão repetida como o índice único do banco. */
export class InMemoryVersionRepository implements IVersionRepository {
    private rows = new Map<string, VersionRecord[]>();

    private records(workspaceId: string, subject: string): VersionRecord[] {
        return this.rows.get(`${workspaceId}|${subject}`) ?? [];
    }

    latest(workspaceId: string, subject: string): Promise<number> {
        return Promise.resolve(
            Math.max(0, ...this.records(workspaceId, subject).map(r => r.version)),
        );
    }

    append(workspaceId: string, subject: string, record: VersionRecord): Promise<void> {
        const records = this.records(workspaceId, subject);
        if (records.some(r => r.version === record.version)) throw versionConflict();
        this.rows.set(`${workspaceId}|${subject}`, [...records, { ...record }]);
        return Promise.resolve();
    }

    list(workspaceId: string, subject: string): Promise<VersionRecord[]> {
        return Promise.resolve(
            [...this.records(workspaceId, subject)].sort((a, b) => b.version - a.version),
        );
    }

    find(workspaceId: string, subject: string, version: number): Promise<VersionRecord | null> {
        const record = this.records(workspaceId, subject).find(r => r.version === version);
        return Promise.resolve(record ? { ...record } : null);
    }

    /** Guarda o estado atual e devolve a função que o repõe. */
    snapshot(): () => void {
        const saved = new Map(this.rows);
        return () => {
            this.rows = new Map(saved);
        };
    }
}
