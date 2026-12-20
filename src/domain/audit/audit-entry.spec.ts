/**
 * Testes da montagem da entrada de auditoria.
 *
 * @module audit-entry.spec
 * @author presencia.com.br
 */
import { auditOf } from '@/domain/audit/audit-entry.js';

const base = { actorId: 'p1', origin: 'user', entity: 'profiles', entityId: 'p1' } as const;

describe('auditOf', () => {
    it('RF-022: sem estado anterior é insert', () => {
        const entry = auditOf({ ...base, before: null, after: { name: 'Ana' } });
        expect(entry).toMatchObject({ action: 'insert', before: null, after: { name: 'Ana' } });
    });

    it('RF-022: com estado anterior é update', () => {
        const entry = auditOf({ ...base, before: { name: 'Ana' }, after: { name: 'Ana Souza' } });
        expect(entry.action).toBe('update');
        expect(entry.before).toEqual({ name: 'Ana' });
    });

    it('datas viram texto ISO no antes e no depois', () => {
        const at = new Date('2026-12-14T12:00:00.000Z');
        const entry = auditOf({ ...base, before: { at }, after: { at, list: ['a'] } });
        expect(entry.before).toEqual({ at: '2026-12-14T12:00:00.000Z' });
        expect(entry.after).toEqual({ at: '2026-12-14T12:00:00.000Z', list: ['a'] });
    });
});
