/**
 * Caso de uso: ler o histórico de versões de um assunto.
 *
 * @module list-versions.service
 * @author presencia.com.br
 */
import { namesById } from '@/application/profiles/names-by-id.js';
import {
    resourceFor,
    type Subject,
    subjectKey,
    VERSIONED_RESOURCES,
    type VersionedResources,
} from '@/application/versions/versioned-subject.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import type { SettingContext } from '@/domain/settings/setting-key.js';
import { subjectNotFound } from '@/domain/versions/version.errors.js';
import { Inject, Injectable } from '@nestjs/common';

/** Uma versão do histórico; a versão 0 é o padrão, sem data nem autor. */
export type VersionItem = {
    version: number;
    value: unknown;
    restoredFrom: number | null;
    createdAt: Date | null;
    authorName: string | null;
};

/** Lista as versões de um assunto da empresa. */
@Injectable()
export class ListVersionsService {
    constructor(
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(VERSIONED_RESOURCES) private readonly resources: VersionedResources,
    ) {}

    /**
     * Da mais nova para a mais antiga, terminando na versão 0 com o valor padrão.
     *
     * @throws DomainError `NOT_FOUND` se o assunto não existe na empresa ou não é versionado
     */
    async execute(
        workspaceId: string,
        subject: Subject,
        ctx: SettingContext,
    ): Promise<VersionItem[]> {
        const resource = resourceFor(this.resources, subject);
        if (!resource) throw subjectNotFound();
        return this.unitOfWork.run(async repos => {
            if (!(await resource.current(repos, workspaceId, subject))) throw subjectNotFound();
            const records = await repos.versions.list(workspaceId, subjectKey(subject));
            const names = await namesById(
                repos.profiles,
                workspaceId,
                records.map(r => r.createdBy),
            );
            const recorded: VersionItem[] = records.map(r => ({
                version: r.version,
                value: r.value,
                restoredFrom: r.restoredFrom,
                createdAt: r.createdAt,
                authorName: names.get(r.createdBy)?.name ?? null,
            }));
            return [
                ...recorded,
                {
                    version: 0,
                    value: await resource.defaultValue(repos, workspaceId, subject, ctx),
                    restoredFrom: null,
                    createdAt: null,
                    authorName: null,
                },
            ];
        });
    }
}
