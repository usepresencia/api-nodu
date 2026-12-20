/**
 * Testes do histórico de versões de um assunto.
 *
 * @module list-versions.service.spec
 * @author presencia.com.br
 */
import { ListVersionsService } from '@/application/versions/list-versions.service.js';
import type { Subject } from '@/application/versions/versioned-subject.js';
import { FakeVersionedResource } from '@test/support/fake-versioned-resource.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';
import { InMemoryVersionRepository } from '@test/support/in-memory-version.repository.js';
import { seedTeam } from '@test/support/seed-team.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-17T12:00:00.000Z');
const later = new Date('2026-12-17T13:00:00.000Z');
const subject: Subject = { kind: 'product', code: 'visao' };
const ctx = { workspaceName: 'Agência X' };

async function setup() {
    const profiles = new InMemoryProfileRepository();
    await seedTeam(profiles, WS, now);
    const versions = new InMemoryVersionRepository();
    const resource = new FakeVersionedResource();
    resource.seed(WS, subject, 'B', 2);
    await versions.append(WS, 'product:visao', {
        version: 1,
        value: 'A',
        restoredFrom: null,
        createdBy: 'owner-1',
        createdAt: now,
    });
    await versions.append(WS, 'product:visao', {
        version: 2,
        value: 'B',
        restoredFrom: 1,
        createdBy: 'quem-saiu',
        createdAt: later,
    });
    const unitOfWork = new InMemoryUnitOfWork(profiles, undefined, undefined, { versions });
    return { service: new ListVersionsService(unitOfWork, { product: resource }) };
}

describe('ListVersionsService', () => {
    it('lista da mais nova para a mais antiga e termina na versão 0, o padrão', async () => {
        const { service } = await setup();
        expect(await service.execute(WS, subject, ctx)).toEqual([
            { version: 2, value: 'B', restoredFrom: 1, createdAt: later, authorName: null },
            { version: 1, value: 'A', restoredFrom: null, createdAt: now, authorName: 'owner-1' },
            {
                version: 0,
                value: { padrao: true },
                restoredFrom: null,
                createdAt: null,
                authorName: null,
            },
        ]);
    });

    it('assunto de outra empresa responde NOT_FOUND', async () => {
        const { service } = await setup();
        await expect(service.execute(OTHER_WS, subject, ctx)).rejects.toMatchObject({
            code: 'NOT_FOUND',
            message: 'Item não encontrado.',
        });
    });

    it('tipo de assunto sem recurso registrado responde NOT_FOUND', async () => {
        const { service } = await setup();
        await expect(
            service.execute(WS, { kind: 'config', key: 'brand' }, ctx),
        ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    });
});
