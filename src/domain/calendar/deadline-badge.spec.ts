/**
 * Testes do calendário de negócio.
 *
 * @module deadline-badge.spec
 * @author presencia.com.br
 */
import { deadlineBadge } from '@/domain/calendar/deadline-badge.js';
import { describe, expect, it } from 'vitest';

const today = '2026-11-16';

describe('deadlineBadge', () => {
    it('etapa feita é Concluído, mesmo vencida', () => {
        expect(deadlineBadge({ status: 'done', dueOn: '2026-11-01' }, today)).toEqual({
            id: 'done',
            label: 'Concluído',
        });
    });

    it('etapa sem prazo é Sem prazo', () => {
        expect(deadlineBadge({ status: 'todo', dueOn: null }, today)).toEqual({
            id: 'no_deadline',
            label: 'Sem prazo',
        });
    });

    it('vencida aguardando o cliente pausa o prazo', () => {
        expect(deadlineBadge({ status: 'waiting_client', dueOn: '2026-11-10' }, today)).toEqual({
            id: 'paused',
            label: 'Aguardando o cliente (prazo paused)',
        });
    });

    it('vencida fora de aguardando o cliente é Atrasado', () => {
        expect(deadlineBadge({ status: 'todo', dueOn: '2026-11-13' }, today)).toEqual({
            id: 'late',
            label: 'Atrasado',
        });
    });

    it('vencida e bloqueada é Atrasado', () => {
        expect(deadlineBadge({ status: 'blocked', dueOn: '2026-11-13' }, today).id).toBe('late');
    });

    it('devolve um selo que não pode ser alterado', () => {
        const badge = deadlineBadge({ status: 'done', dueOn: null }, today);
        expect(Object.isFrozen(badge)).toBe(true);
    });

    it('vencendo due_today é Vence due_today', () => {
        expect(deadlineBadge({ status: 'in_progress', dueOn: today }, today)).toEqual({
            id: 'due_today',
            label: 'Vence due_today',
        });
    });

    it('prazo futuro é No prazo, inclusive aguardando o cliente', () => {
        expect(deadlineBadge({ status: 'todo', dueOn: '2026-11-17' }, today)).toEqual({
            id: 'on_time',
            label: 'No prazo',
        });
        expect(deadlineBadge({ status: 'waiting_client', dueOn: '2026-11-20' }, today).id).toBe(
            'on_time',
        );
    });
});
