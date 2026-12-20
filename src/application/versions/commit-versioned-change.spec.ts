/**
 * Testes da gravação versionada.
 *
 * @module commit-versioned-change.spec
 * @author presencia.com.br
 */
import { commitVersionedChange } from '@/application/versions/commit-versioned-change.js';
import type { Subject } from '@/application/versions/versioned-subject.js';
import type {
    IUnitOfWork,
    TransactionalRepositories,
} from '@/domain/repositories/unit-of-work.interface.js';
import { FakeVersionedResource } from '@test/support/fake-versioned-resource.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';
import { InMemoryVersionRepository } from '@test/support/in-memory-version.repository.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-17T12:00:00.000Z');
const subject: Subject = { kind: 'config', key: 'brand' };

/** Desfaz versões, recurso e auditoria quando o trabalho lança, como uma transação. */
class RollbackUnitOfWork implements IUnitOfWork {
    runs = 0;

    constructor(
        private readonly inner: InMemoryUnitOfWork,
        private readonly stores: { snapshot(): () => void }[],
    ) {}

    async run<T>(work: (repos: TransactionalRepositories) => Promise<T>): Promise<T> {
        this.runs += 1;
        const restores = this.stores.map(store => store.snapshot());
        const audited = this.inner.audit.entries.length;
        try {
            return await this.inner.run(work);
        } catch (error) {
            restores.forEach(restore => restore());
            this.inner.audit.entries.splice(audited);
            throw error;
        }
    }
}

function setup() {
    const versions = new InMemoryVersionRepository();
    const resource = new FakeVersionedResource();
    resource.seed(WS, subject, 'v0');
    const inner = new InMemoryUnitOfWork(new InMemoryProfileRepository(), undefined, undefined, {
        versions,
    });
    const unitOfWork = new RollbackUnitOfWork(inner, [versions, resource]);
    const commit = (input: {
        expectedVersion: number;
        value: unknown;
        restoredFrom?: number;
        workspaceId?: string;
    }) =>
        commitVersionedChange(
            { unitOfWork, clock: { now: () => now } },
            {
                workspaceId: input.workspaceId ?? WS,
                actorId: 'owner-1',
                subject,
                expectedVersion: input.expectedVersion,
                value: input.value,
                restoredFrom: input.restoredFrom ?? null,
                resource,
            },
        );
    return { versions, resource, unitOfWork, audit: inner.audit, commit };
}

describe('commitVersionedChange', () => {
    it('grava a versão seguinte à última, com o valor, o autor e a data', async () => {
        const { versions, resource, audit, commit, unitOfWork } = setup();
        expect(await commit({ expectedVersion: 0, value: { a: 1 } })).toBe(1);
        expect(await commit({ expectedVersion: 1, value: { a: 2 } })).toBe(2);

        expect(await versions.list(WS, 'config:brand')).toEqual([
            {
                version: 2,
                value: { a: 2 },
                restoredFrom: null,
                createdBy: 'owner-1',
                createdAt: now,
            },
            {
                version: 1,
                value: { a: 1 },
                restoredFrom: null,
                createdBy: 'owner-1',
                createdAt: now,
            },
        ]);
        expect(await resource.current(null, WS, subject)).toEqual({ version: 2, value: { a: 2 } });
        expect(audit.entries).toHaveLength(2);
        expect(audit.workspaces).toEqual([WS, WS]);
        expect(unitOfWork.runs).toBe(2);
    });

    it('grava restoredFrom e aceita valor nulo', async () => {
        const { versions, resource, commit } = setup();
        await commit({ expectedVersion: 0, value: { a: 1 } });
        await commit({ expectedVersion: 1, value: null, restoredFrom: 0 });
        expect((await versions.list(WS, 'config:brand'))[0]).toMatchObject({
            version: 2,
            value: null,
            restoredFrom: 0,
        });
        expect(resource.writes.at(-1)?.value).toBeNull();
    });

    it('passa ao recurso o mesmo instante gravado na versão', async () => {
        const { resource, commit } = setup();
        await commit({ expectedVersion: 0, value: { a: 1 } });
        expect(resource.writes[0]?.now).toEqual(now);
    });

    it('assunto que não existe na empresa responde NOT_FOUND dentro da transação e nada é gravado', async () => {
        const { versions, resource, audit, commit, unitOfWork } = setup();
        await expect(
            commit({ expectedVersion: 0, value: { a: 1 }, workspaceId: OTHER_WS }),
        ).rejects.toMatchObject({ code: 'NOT_FOUND', message: 'Item não encontrado.' });
        expect(unitOfWork.runs).toBe(1);
        expect(await versions.latest(OTHER_WS, 'config:brand')).toBe(0);
        expect(resource.writes).toHaveLength(0);
        expect(audit.entries).toHaveLength(0);
    });

    it('versão esperada diferente da atual responde CONFLICT e nada é gravado', async () => {
        const { versions, resource, audit, commit } = setup();
        await commit({ expectedVersion: 0, value: { a: 1 } });
        await expect(commit({ expectedVersion: 0, value: { a: 2 } })).rejects.toMatchObject({
            code: 'CONFLICT',
            message:
                'Alguém alterou isto enquanto você editava. Recarregue para ver a versão atual.',
        });
        expect(await versions.latest(WS, 'config:brand')).toBe(1);
        expect(resource.writes).toHaveLength(1);
        expect(audit.entries).toHaveLength(1);
    });

    it('confere a versão lida pelo recurso, sem reler o histórico', async () => {
        const { versions, resource, commit } = setup();
        resource.seed(WS, subject, 'v4', 4);
        const latest = vi.spyOn(versions, 'latest');
        await expect(commit({ expectedVersion: 0, value: { a: 1 } })).rejects.toMatchObject({
            code: 'CONFLICT',
        });
        expect(await commit({ expectedVersion: 4, value: { a: 1 } })).toBe(5);
        expect(latest).not.toHaveBeenCalled();
    });

    it('lê a resposta na mesma transação, depois da gravação', async () => {
        const { resource, commit, unitOfWork } = setup();
        const read = await commitVersionedChange(
            { unitOfWork, clock: { now: () => now } },
            {
                workspaceId: WS,
                actorId: 'owner-1',
                subject,
                expectedVersion: 0,
                value: { a: 1 },
                restoredFrom: null,
                resource,
            },
            repos => resource.current(repos, WS, subject),
        );
        expect(read).toEqual({ version: 1, value: { a: 1 } });
        expect(unitOfWork.runs).toBe(1);
        expect(await commit({ expectedVersion: 1, value: { a: 2 } })).toBe(2);
    });

    it('falha da auditoria desfaz o valor e a versão: tudo na mesma transação', async () => {
        const { versions, resource, audit, commit } = setup();
        vi.spyOn(audit, 'append').mockRejectedValueOnce(new Error('banco caiu'));
        await expect(commit({ expectedVersion: 0, value: { a: 1 } })).rejects.toThrow('banco caiu');
        expect(await versions.latest(WS, 'config:brand')).toBe(0);
        expect(await resource.current(null, WS, subject)).toEqual({ version: 0, value: 'v0' });
        expect(audit.entries).toHaveLength(0);
    });

    it('valor undefined é erro de programação, antes de abrir a transação', async () => {
        const { unitOfWork, commit } = setup();
        await expect(commit({ expectedVersion: 0, value: undefined })).rejects.toThrow(/undefined/);
        expect(unitOfWork.runs).toBe(0);
    });
});
