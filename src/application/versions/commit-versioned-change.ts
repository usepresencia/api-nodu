/**
 * Grava a mudança de um assunto versionado com a versão nova e a auditoria.
 *
 * @module commit-versioned-change
 * @author presencia.com.br
 */
import {
    subjectKey,
    type Subject,
    type VersionedResource,
} from '@/application/versions/versioned-subject.js';
import type { IClock } from '@/domain/clock.js';
import type { IUnitOfWork } from '@/domain/repositories/unit-of-work.interface.js';
import { subjectNotFound, versionConflict } from '@/domain/versions/version.errors.js';

/** O que gravar: `value` é o valor completo ou nulo (volta ao padrão); `restoredFrom` diz qual versão voltou. */
export type VersionedChange = {
    workspaceId: string;
    actorId: string;
    subject: Subject;
    expectedVersion: number;
    value: unknown;
    restoredFrom: number | null;
    resource: VersionedResource;
};

/**
 * Numa só transação, confere que o assunto existe na empresa e a versão lida, grava o valor pelo
 * recurso, a auditoria e a versão seguinte. Devolve o número da versão nova.
 *
 * @throws DomainError `NOT_FOUND` se o assunto não existe na empresa; `CONFLICT` se a versão atual
 *   não é `expectedVersion`
 * @throws Error se `value` é `undefined`
 */
export async function commitVersionedChange(
    deps: { unitOfWork: IUnitOfWork; clock: IClock },
    input: VersionedChange,
): Promise<number> {
    if (input.value === undefined) {
        throw new Error('commitVersionedChange exige um valor ou null, não undefined.');
    }
    const { workspaceId, actorId, subject, value, restoredFrom, resource } = input;
    const key = subjectKey(subject);
    return deps.unitOfWork.run(async repos => {
        if (!(await resource.current(repos, workspaceId, subject))) throw subjectNotFound();
        const current = await repos.versions.latest(workspaceId, key);
        if (current !== input.expectedVersion) throw versionConflict();
        const version = current + 1;
        const now = deps.clock.now();
        const entry = await resource.write(
            repos,
            workspaceId,
            subject,
            value,
            actorId,
            version,
            now,
        );
        await repos.audit.append(workspaceId, entry);
        await repos.versions.append(workspaceId, key, {
            version,
            value,
            restoredFrom,
            createdBy: actorId,
            createdAt: now,
        });
        return version;
    });
}
