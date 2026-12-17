/**
 * Testes da restauração de uma versão.
 *
 * @module restore-version.service.spec
 * @author presencia.com.br
 */
import { commitVersionedChange } from '@/application/versions/commit-versioned-change.js';
import { RestoreVersionService } from '@/application/versions/restore-version.service.js';
import type { Subject } from '@/application/versions/versioned-subject.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import { FakeVersionedResource } from '@test/support/fake-versioned-resource.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';
import { InMemoryVersionRepository } from '@test/support/in-memory-version.repository.js';
import { seedTeam } from '@test/support/seed-team.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-17T12:00:00.000Z');
const subject: Subject = { kind: 'product', code: 'visao' };

async function setup() {
    const profiles = new InMemoryProfileRepository();
    await seedTeam(profiles, WS, now);
    const versions = new InMemoryVersionRepository();
    const resource = new FakeVersionedResource();
    resource.seed(WS, subject, 'v0');
    const unitOfWork = new InMemoryUnitOfWork(profiles, undefined, undefined, { versions });
    const clock = { now: () => now };
    for (const [index, value] of ['A', 'B', 'C'].entries()) {
        await commitVersionedChange(
            { unitOfWork, clock },
            {
                workspaceId: WS,
                actorId: 'owner-1',
                subject,
                expectedVersion: index,
                value,
                restoredFrom: null,
                resource,
            },
        );
    }
    const service = new RestoreVersionService(unitOfWork, clock, { product: resource });
    const owner = (await profiles.findById(WS, 'owner-1')) as Profile;
    const sales = (await profiles.findById(WS, 'p1')) as Profile;
    return { versions, resource, service, owner, sales, audit: unitOfWork.audit };
}

describe('RestoreVersionService', () => {
    it('restaurar a versão 2 de 3 grava a 4 com restoredFrom 2 e o valor da 2', async () => {
        const { versions, resource, service, owner, audit } = await setup();
        expect(await service.execute(WS, owner, subject, 2, 3)).toBe(4);
        expect((await versions.list(WS, 'product:visao'))[0]).toEqual({
            version: 4,
            value: 'B',
            restoredFrom: 2,
            createdBy: 'owner-1',
            createdAt: now,
        });
        expect(await resource.current(null, WS, subject)).toEqual({ version: 4, value: 'B' });
        expect(audit.entries).toHaveLength(4);
    });

    it('restaurar a versão 0 passa valor nulo ao recurso e grava restoredFrom 0', async () => {
        const { versions, resource, service, owner } = await setup();
        expect(await service.execute(WS, owner, subject, 0, 3)).toBe(4);
        expect((await versions.list(WS, 'product:visao'))[0]).toMatchObject({
            version: 4,
            value: null,
            restoredFrom: 0,
        });
        expect(resource.writes.at(-1)?.value).toBeNull();
    });

    it('versão inexistente responde NOT_FOUND e nada é gravado', async () => {
        const { versions, service, owner } = await setup();
        await expect(service.execute(WS, owner, subject, 5, 3)).rejects.toMatchObject({
            code: 'NOT_FOUND',
            message: 'Versão não encontrada.',
        });
        expect(await versions.latest(WS, 'product:visao')).toBe(3);
    });

    it('assunto de outra empresa responde NOT_FOUND e nada é gravado', async () => {
        const { versions, service, owner } = await setup();
        await expect(service.execute(OTHER_WS, owner, subject, 2, 3)).rejects.toMatchObject({
            code: 'NOT_FOUND',
        });
        expect(await versions.latest(OTHER_WS, 'product:visao')).toBe(0);
        expect(await versions.latest(WS, 'product:visao')).toBe(3);
    });

    it('tipo de assunto sem recurso registrado responde NOT_FOUND', async () => {
        const { service, owner } = await setup();
        await expect(
            service.execute(WS, owner, { kind: 'config', key: 'brand' }, 0, 0),
        ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    });

    it('quem não está nos writers do recurso recebe FORBIDDEN', async () => {
        const { versions, service, sales } = await setup();
        await expect(service.execute(WS, sales, subject, 2, 3)).rejects.toMatchObject({
            code: 'FORBIDDEN',
        });
        expect(await versions.latest(WS, 'product:visao')).toBe(3);
    });

    it('pergunta ao recurso quem grava aquele assunto', async () => {
        const { resource, service, owner } = await setup();
        const writers = vi.spyOn(resource, 'writers');
        await service.execute(WS, owner, subject, 2, 3);
        expect(writers).toHaveBeenCalledWith(subject);
    });

    it('versão lida desatualizada responde CONFLICT', async () => {
        const { versions, service, owner } = await setup();
        await expect(service.execute(WS, owner, subject, 1, 2)).rejects.toMatchObject({
            code: 'CONFLICT',
        });
        expect(await versions.latest(WS, 'product:visao')).toBe(3);
    });
});
