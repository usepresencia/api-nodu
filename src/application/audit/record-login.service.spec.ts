/**
 * Testes do registro de login da equipe.
 *
 * @module record-login.service.spec
 * @author presencia.com.br
 */
import { RecordLoginService } from '@/application/audit/record-login.service.js';
import type {
    AccessEntry,
    IAccessLogRepository,
} from '@/domain/repositories/access-log.repository.interface.js';
import { Logger } from '@nestjs/common';
import { WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-14T12:00:00.000Z');
const clock = { now: () => now };

class FakeAccessLog implements IAccessLogRepository {
    sinceSeen: Date | null = null;
    entries: AccessEntry[] = [];
    fail = false;

    recordUnlessRecent(_workspaceId: string, entry: AccessEntry, since: Date): Promise<boolean> {
        if (this.fail) return Promise.reject(new TypeError('boom ana@x.com'));
        this.sinceSeen = since;
        this.entries.push(entry);
        return Promise.resolve(true);
    }

    latest(): Promise<never[]> {
        return Promise.resolve([]);
    }
}

describe('RecordLoginService', () => {
    it('RN-036: grava login da equipe com aparelho e IP truncado, janela de 30 minutos', async () => {
        const repo = new FakeAccessLog();
        await new RecordLoginService(repo, clock).execute(WS, 'p1', {
            ip: '177.10.20.30',
            userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 Safari/537.36',
        });
        expect(repo.entries).toEqual([
            {
                kind: 'login',
                who: 'team',
                profileId: 'p1',
                device: 'Computador · Chrome · Windows',
                ipPrefix: '177.10.20.x',
                city: null,
                region: null,
                country: null,
            },
        ]);
        expect(repo.sinceSeen).toEqual(new Date('2026-12-14T11:30:00.000Z'));
    });

    it('RN-036: sem IP nem userAgent grava o padrão e ipPrefix nulo', async () => {
        const repo = new FakeAccessLog();
        await new RecordLoginService(repo, clock).execute(WS, 'p1', {});
        expect(repo.entries[0]).toMatchObject({
            device: 'Computador · Navegador',
            ipPrefix: null,
        });
    });

    it('RN-036: falha ao gravar não propaga', async () => {
        const repo = new FakeAccessLog();
        repo.fail = true;
        const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
        try {
            await expect(
                new RecordLoginService(repo, clock).execute(WS, 'p1', {}),
            ).resolves.toBeUndefined();
            expect(error).toHaveBeenCalledWith(
                expect.stringContaining('Falha ao registrar o login:'),
            );
        } finally {
            error.mockRestore();
        }
    });
});
