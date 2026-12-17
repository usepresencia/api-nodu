/**
 * Regras de prazo em memória para os testes unitários.
 *
 * @module in-memory-deadline-rule.repository
 * @author presencia.com.br
 */
import { DEADLINE_EVENTS } from '@/domain/deadline-rules/deadline-events.js';
import type { DeadlineRule } from '@/domain/deadline-rules/deadline-rule.js';
import type { IDeadlineRuleRepository } from '@/domain/repositories/deadline-rule.repository.interface.js';
import { randomUUID } from 'node:crypto';

/** Regras por empresa, na ordem de inclusão; a semente segue o catálogo. */
export class InMemoryDeadlineRuleRepository implements IDeadlineRuleRepository {
    private rows: { workspaceId: string; rule: DeadlineRule }[] = [];

    list(workspaceId: string, filter: { archived: boolean }): Promise<DeadlineRule[]> {
        return Promise.resolve(
            this.rows
                .filter(row => row.workspaceId === workspaceId)
                .filter(row => (row.rule.archivedAt !== null) === filter.archived)
                .map(row => ({ ...row.rule })),
        );
    }

    findById(workspaceId: string, id: string): Promise<DeadlineRule | null> {
        const row = this.rows.find(r => r.workspaceId === workspaceId && r.rule.id === id);
        return Promise.resolve(row ? { ...row.rule } : null);
    }

    lock(workspaceId: string, id: string): Promise<DeadlineRule | null> {
        return this.findById(workspaceId, id);
    }

    insert(workspaceId: string, rule: DeadlineRule): Promise<void> {
        this.rows.push({ workspaceId, rule: { ...rule } });
        return Promise.resolve();
    }

    save(workspaceId: string, rule: DeadlineRule): Promise<void> {
        const row = this.rows.find(r => r.workspaceId === workspaceId && r.rule.id === rule.id);
        if (!row) throw new Error('A regra de prazo não pertence à empresa informada.');
        row.rule = {
            ...rule,
            event: row.rule.event,
            defaultValue: row.rule.defaultValue,
            archivedAt: row.rule.archivedAt,
        };
        return Promise.resolve();
    }

    setArchivedAt(workspaceId: string, id: string, archivedAt: Date | null): Promise<void> {
        const row = this.rows.find(r => r.workspaceId === workspaceId && r.rule.id === id);
        if (!row) throw new Error('A regra de prazo não pertence à empresa informada.');
        row.rule = { ...row.rule, archivedAt };
        return Promise.resolve();
    }

    seedDefaults(workspaceId: string): Promise<void> {
        if (this.rows.some(row => row.workspaceId === workspaceId)) return Promise.resolve();
        for (const event of DEADLINE_EVENTS) {
            const value = { ...event.initialRule, active: true };
            this.rows.push({
                workspaceId,
                rule: {
                    ...value,
                    id: randomUUID(),
                    event: event.code,
                    version: 0,
                    archivedAt: null,
                    createdAt: new Date(0),
                    defaultValue: value,
                },
            });
        }
        return Promise.resolve();
    }
}
