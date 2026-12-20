/**
 * Unidade de trabalho e trilha de auditoria em memória para os testes unitários.
 *
 * @module in-memory-unit-of-work
 * @author presencia.com.br
 */
import type { AuditEntry } from '@/domain/audit/audit-entry.js';
import type { IAccessEventRepository } from '@/domain/repositories/access-event.repository.interface.js';
import type {
    AuditRecord,
    IAuditLogRepository,
} from '@/domain/repositories/audit-log.repository.interface.js';
import type { IProfileRepository } from '@/domain/repositories/profile.repository.interface.js';
import type {
    IUnitOfWork,
    TransactionalRepositories,
} from '@/domain/repositories/unit-of-work.interface.js';
import { InMemoryProductMethodRepository } from './in-memory-product-method.repository.js';

/** Guarda as entradas num vetor; `workspaces` tem a empresa de cada uma, na mesma ordem. */
export class InMemoryAuditLogRepository implements IAuditLogRepository {
    readonly entries: AuditEntry[] = [];
    readonly workspaces: string[] = [];

    append(workspaceId: string, entry: AuditEntry): Promise<void> {
        this.entries.push(entry);
        this.workspaces.push(workspaceId);
        return Promise.resolve();
    }

    latest(workspaceId: string, limit: number): Promise<AuditRecord[]> {
        const records = this.entries
            .map((entry, index) => ({
                ...entry,
                id: String(index + 1),
                createdAt: new Date(0),
            }))
            .filter((_, index) => this.workspaces[index] === workspaceId);
        return Promise.resolve(records.reverse().slice(0, limit));
    }
}

/** Eventos de acesso registrados num mapa. */
export class InMemoryAccessEventRepository implements IAccessEventRepository {
    readonly rows = new Map<
        string,
        { workspaceId: string; identityId: string; occurredAt: Date }
    >();

    record(
        workspaceId: string,
        event: { id: string; identityId: string; occurredAt: Date },
    ): Promise<boolean> {
        if (this.rows.has(event.id)) return Promise.resolve(false);
        this.rows.set(event.id, {
            workspaceId,
            identityId: event.identityId,
            occurredAt: event.occurredAt,
        });
        return Promise.resolve(true);
    }

    latestOccurredAt(
        workspaceId: string,
        identityId: string,
        exceptId?: string,
    ): Promise<Date | null> {
        const times = [...this.rows.entries()]
            .filter(
                ([id, row]) =>
                    id !== exceptId &&
                    row.workspaceId === workspaceId &&
                    row.identityId === identityId,
            )
            .map(([, row]) => row.occurredAt.getTime());
        return Promise.resolve(times.length ? new Date(Math.max(...times)) : null);
    }

    prune(before: Date): Promise<number> {
        let removed = 0;
        for (const [id, row] of [...this.rows.entries()]) {
            const newer = [...this.rows.entries()].some(
                ([otherId, other]) =>
                    other.workspaceId === row.workspaceId &&
                    other.identityId === row.identityId &&
                    (other.occurredAt > row.occurredAt ||
                        (other.occurredAt.getTime() === row.occurredAt.getTime() && otherId > id)),
            );
            if (row.occurredAt < before && newer) {
                this.rows.delete(id);
                removed += 1;
            }
        }
        return Promise.resolve(removed);
    }
}

/** Repositórios de configurações que cada teste entrega quando usa. */
type ConfigRepositories = Omit<TransactionalRepositories, 'profiles' | 'audit' | 'accessEvents'>;

/** Passa os repositórios em memória adiante, sem transação real; só os de `config` informados existem. */
export class InMemoryUnitOfWork implements IUnitOfWork {
    private readonly productMethods = new InMemoryProductMethodRepository();
    constructor(
        readonly profiles: IProfileRepository,
        readonly audit: InMemoryAuditLogRepository = new InMemoryAuditLogRepository(),
        readonly accessEvents: InMemoryAccessEventRepository = new InMemoryAccessEventRepository(),
        readonly config: Partial<ConfigRepositories> = {},
    ) {}

    run<T>(work: (repos: TransactionalRepositories) => Promise<T>): Promise<T> {
        return work({
            ...(this.config as ConfigRepositories),
            profiles: this.profiles,
            audit: this.audit,
            accessEvents: this.accessEvents,
            productMethods: this.config.productMethods ?? this.productMethods,
        });
    }
}
