/**
 * Recurso versionado de mentira para os testes unitários do núcleo de versões.
 *
 * @module fake-versioned-resource
 * @author presencia.com.br
 */
import type { Subject, VersionedResource } from '@/application/versions/versioned-subject.js';
import type { Role } from '@/domain/access/role.js';
import { auditOf } from '@/domain/audit/audit-entry.js';

/** Guarda o valor atual de cada assunto conhecido; assunto desconhecido não existe (`current` nulo). */
export class FakeVersionedResource implements VersionedResource {
    private values = new Map<string, { version: number; value: unknown }>();
    readonly writes: { workspaceId: string; subject: Subject; value: unknown; now: Date }[] = [];

    constructor(private readonly roles: readonly Role[] = ['owner']) {}

    writers(): readonly Role[] {
        return this.roles;
    }

    private id(workspaceId: string, subject: Subject): string {
        return `${workspaceId}|${JSON.stringify(subject)}`;
    }

    /** Faz o assunto existir na empresa, com o valor e a versão informados. */
    seed(workspaceId: string, subject: Subject, value: unknown, version = 0): void {
        this.values.set(this.id(workspaceId, subject), { version, value });
    }

    current(
        _repos: unknown,
        workspaceId: string,
        subject: Subject,
    ): Promise<{ version: number; value: unknown } | null> {
        return Promise.resolve(this.values.get(this.id(workspaceId, subject)) ?? null);
    }

    defaultValue(): Promise<unknown> {
        return Promise.resolve({ padrao: true });
    }

    write(
        _repos: unknown,
        workspaceId: string,
        subject: Subject,
        value: unknown,
        actorId: string,
        version: number,
        now: Date,
    ) {
        const before = this.values.get(this.id(workspaceId, subject)) ?? null;
        this.values.set(this.id(workspaceId, subject), { version, value });
        this.writes.push({ workspaceId, subject, value, now });
        return Promise.resolve(
            auditOf({
                actorId,
                origin: 'user',
                entity: 'fake',
                entityId: JSON.stringify(subject),
                before: before && { value: before.value },
                after: { value },
            }),
        );
    }

    /** Guarda o estado atual e devolve a função que o repõe. */
    snapshot(): () => void {
        const saved = new Map(this.values);
        return () => {
            this.values = new Map(saved);
        };
    }
}
