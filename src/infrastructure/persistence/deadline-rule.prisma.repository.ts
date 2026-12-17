/**
 * Repositório das regras de prazo sobre o Prisma.
 *
 * @module deadline-rule.prisma.repository
 * @author presencia.com.br
 */
import { lockRow } from './row-lock.js';
import { assertUpdatedInWorkspace } from './workspace-ownership.js';

import type { DeadlineRule } from '@/domain/deadline-rules/deadline-rule.js';
import { initialDeadlineRules } from '@/domain/deadline-rules/initial-deadline-rules.js';
import type { IDeadlineRuleRepository } from '@/domain/repositories/deadline-rule.repository.interface.js';
import {
    toDomain,
    toPersistence,
} from '@/infrastructure/persistence/deadline-rule.prisma.mapper.js';
import type { Prisma } from '@prisma/client';
import { advisoryXactLock } from './advisory-lock.js';

/** Implementação Prisma do `IDeadlineRuleRepository`; recebe o cliente ou o de uma transação. */
export class DeadlineRulePrismaRepository implements IDeadlineRuleRepository {
    constructor(private readonly db: Prisma.TransactionClient) {}

    async list(workspaceId: string, filter: { archived: boolean }): Promise<DeadlineRule[]> {
        const rows = await this.db.deadlineRule.findMany({
            where: { workspaceId, archivedAt: filter.archived ? { not: null } : null },
            orderBy: [{ createdAt: 'asc' }, { name: 'asc' }, { id: 'asc' }],
        });
        return rows.map(toDomain);
    }

    async findById(workspaceId: string, id: string): Promise<DeadlineRule | null> {
        const row = await this.db.deadlineRule.findFirst({ where: { id, workspaceId } });
        return row ? toDomain(row) : null;
    }

    async lock(workspaceId: string, id: string): Promise<DeadlineRule | null> {
        await lockRow(this.db, 'deadline_rules', workspaceId, id);
        return this.findById(workspaceId, id);
    }

    async insert(workspaceId: string, rule: DeadlineRule): Promise<void> {
        await this.db.deadlineRule.create({
            data: toPersistence(workspaceId, rule),
        });
    }

    async save(workspaceId: string, rule: DeadlineRule): Promise<void> {
        const { count } = await this.db.deadlineRule.updateMany({
            where: { id: rule.id, workspaceId },
            data: {
                name: rule.name,
                offset: rule.offset,
                unit: rule.unit,
                role: rule.role,
                active: rule.active,
                version: rule.version,
            },
        });
        assertUpdatedInWorkspace(count, 'A regra de prazo');
    }

    async setArchivedAt(workspaceId: string, id: string, archivedAt: Date | null): Promise<void> {
        const { count } = await this.db.deadlineRule.updateMany({
            where: { id, workspaceId },
            data: { archivedAt },
        });
        assertUpdatedInWorkspace(count, 'A regra de prazo');
    }

    /** Trava a empresa até o fim da transação e só semeia se ela não tem nenhuma regra. */
    async seedDefaults(workspaceId: string): Promise<void> {
        await advisoryXactLock(this.db, `deadline_rules:${workspaceId}`);
        const existing = await this.db.deadlineRule.count({ where: { workspaceId } });
        if (existing > 0) return;
        await this.db.deadlineRule.createMany({
            data: initialDeadlineRules().map(value => ({ ...value, workspaceId })),
        });
    }
}
