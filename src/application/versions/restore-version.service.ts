/**
 * Caso de uso: o proprietário restaura uma versão de um assunto.
 *
 * @module restore-version.service
 * @author presencia.com.br
 */
import { commitVersionedChange } from '@/application/versions/commit-versioned-change.js';
import {
    resourceFor,
    type Subject,
    subjectKey,
    VERSIONED_RESOURCES,
    type VersionedResources,
} from '@/application/versions/versioned-subject.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import {
    subjectNotFound,
    subjectWriteForbidden,
    versionNotFound,
} from '@/domain/versions/version.errors.js';
import { Inject, Injectable } from '@nestjs/common';

/** Torna atual o valor de uma versão, gravando a versão seguinte. */
@Injectable()
export class RestoreVersionService {
    constructor(
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(CLOCK) private readonly clock: IClock,
        @Inject(VERSIONED_RESOURCES) private readonly resources: VersionedResources,
    ) {}

    /**
     * Grava o valor da versão `version` (nulo para a versão 0, o padrão) como versão nova com
     * `restoredFrom = version`. Devolve o número da versão nova.
     *
     * @throws DomainError `NOT_FOUND` se o assunto ou a versão não existem; `FORBIDDEN` se o papel
     *   não grava o assunto; `CONFLICT` se `expectedVersion` não é a atual
     */
    async execute(
        workspaceId: string,
        actor: Profile,
        subject: Subject,
        version: number,
        expectedVersion: number,
    ): Promise<number> {
        const resource = resourceFor(this.resources, subject);
        if (!resource) throw subjectNotFound();
        if (!resource.writers(subject).some(role => actor.roles.includes(role))) {
            throw subjectWriteForbidden();
        }
        const value = await this.unitOfWork.run(async repos => {
            if (!(await resource.current(repos, workspaceId, subject))) throw subjectNotFound();
            if (version === 0) return null;
            const records = await repos.versions.list(workspaceId, subjectKey(subject));
            const record = records.find(r => r.version === version);
            if (!record) throw versionNotFound();
            return record.value;
        });
        return commitVersionedChange(
            { unitOfWork: this.unitOfWork, clock: this.clock },
            {
                workspaceId,
                actorId: actor.id,
                subject,
                expectedVersion,
                value,
                restoredFrom: version,
                resource,
            },
        );
    }
}
