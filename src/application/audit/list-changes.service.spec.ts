/**
 * Testes da leitura do registro de alterações.
 *
 * @module list-changes.service.spec
 * @author presencia.com.br
 */
import { ListAccessesService } from '@/application/audit/list-accesses.service.js';
import { ListChangesService } from '@/application/audit/list-changes.service.js';
import type { IAccessLogRepository } from '@/domain/repositories/access-log.repository.interface.js';
import type { IAuditLogRepository } from '@/domain/repositories/audit-log.repository.interface.js';
import type { IProfileRepository } from '@/domain/repositories/profile.repository.interface.js';
import { WS } from '@test/support/workspaces.js';

const names = (list: { id: string; name: string }[]) =>
    ({
        findNames: (_workspaceId: string, ids: readonly string[]) =>
            Promise.resolve(list.filter(p => ids.includes(p.id))),
    }) as unknown as IProfileRepository;

describe('ListChangesService', () => {
    it('RF-023: junta o nome do autor; autor nulo ou inexistente vira null; pede 80', async () => {
        const base = {
            createdAt: new Date(),
            origin: 'user' as const,
            entity: 'profile',
            entityId: 'e',
            action: 'update' as const,
            before: null,
            after: {},
        };
        let asked = 0;
        const audit: IAuditLogRepository = {
            append: () => Promise.resolve(),
            latest: (_workspaceId, limit) => {
                asked = limit;
                return Promise.resolve([
                    { ...base, id: '3', actorId: 'p1' },
                    { ...base, id: '2', actorId: null },
                    { ...base, id: '1', actorId: 'gone' },
                ]);
            },
        };
        const result = await new ListChangesService(
            audit,
            names([{ id: 'p1', name: 'Ana' }]),
        ).execute(WS);
        expect(asked).toBe(80);
        expect(result.map(r => r.actor)).toEqual([{ id: 'p1', name: 'Ana' }, null, null]);
    });
});

describe('ListAccessesService', () => {
    it('RF-023: junta o nome do perfil e pede 80', async () => {
        let asked = 0;
        const access: IAccessLogRepository = {
            recordUnlessRecent: () => Promise.resolve(true),
            latest: (_workspaceId, limit) => {
                asked = limit;
                return Promise.resolve([
                    {
                        id: 'a',
                        occurredAt: new Date(),
                        kind: 'login',
                        who: 'team',
                        profileId: 'p1',
                        city: null,
                        region: null,
                        country: null,
                        device: 'd',
                        ipPrefix: null,
                    },
                ]);
            },
        };
        const result = await new ListAccessesService(
            access,
            names([{ id: 'p1', name: 'Ana' }]),
        ).execute(WS);
        expect(asked).toBe(80);
        expect(result[0]?.profile).toEqual({ id: 'p1', name: 'Ana' });
    });
});
