/**
 * Repositório das regras de prazo sobre o Prisma.
 *
 * @module deadline-rule.prisma.repository
 * @author presencia.com.br
 */
import { DEADLINE_EVENTS } from '@/domain/deadline-rules/deadline-events.js';
import type { DeadlineRule } from '@/domain/deadline-rules/deadline-rule.js';
import type { IDeadlineRuleRepository } from '@/domain/repositories/deadline-rule.repository.interface.js';
import { toDomain } from '@/infrastructure/persistence/deadline-rule.prisma.mapper.js';
import type { Prisma } from '@prisma/client';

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
        await this.db
            .$queryRaw`SELECT id FROM deadline_rules WHERE id = ${id}::uuid AND workspace_id = ${workspaceId}::uuid FOR UPDATE`;
        return this.findById(workspaceId, id);
    }

    async insert(workspaceId: string, rule: DeadlineRule): Promise<void> {
        await this.db.deadlineRule.create({
            data: {
                id: rule.id,
                workspaceId,
                event: rule.event,
                name: rule.name,
                offset: rule.offset,
                unit: rule.unit,
                role: rule.role,
                active: rule.active,
                version: rule.version,
                archivedAt: rule.archivedAt,
                createdAt: rule.createdAt,
                defaultValue: rule.defaultValue,
            },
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
        if (count === 0) throw new Error('A regra de prazo não pertence à empresa informada.');
    }

    async setArchivedAt(workspaceId: string, id: string, archivedAt: Date | null): Promise<void> {
        const { count } = await this.db.deadlineRule.updateMany({
            where: { id, workspaceId },
            data: { archivedAt },
        });
        if (count === 0) throw new Error('A regra de prazo não pertence à empresa informada.');
    }

    /** Trava a empresa até o fim da transação e só semeia se ela não tem nenhuma regra. */
    async seedDefaults(workspaceId: string): Promise<void> {
        await this.db
            .$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`deadline_rules:${workspaceId}`}, 0))`;
        const existing = await this.db.deadlineRule.count({ where: { workspaceId } });
        if (existing > 0) return;
        await this.db.deadlineRule.createMany({
            data: DEADLINE_EVENTS.map(event => {
                const value = { ...event.initialRule, active: true };
                return { ...value, event: event.code, workspaceId, defaultValue: value };
            }),
        });
    }
}
