import { deadlineBadge } from '@/domain/calendar/deadline-badge.js';
import { describe, expect, it } from 'vitest';

const today = '2026-11-16';

describe('deadlineBadge', () => {
    it('etapa feita é Concluído, mesmo vencida', () => {
        expect(deadlineBadge({ status: 'feito', dueOn: '2026-11-01' }, today)).toEqual({
            id: 'concluido',
            label: 'Concluído',
        });
    });

    it('etapa sem prazo é Sem prazo', () => {
        expect(deadlineBadge({ status: 'a_fazer', dueOn: null }, today)).toEqual({
            id: 'sem_prazo',
            label: 'Sem prazo',
        });
    });

    it('vencida aguardando o cliente pausa o prazo', () => {
        expect(deadlineBadge({ status: 'aguardando_cliente', dueOn: '2026-11-10' }, today)).toEqual(
            {
                id: 'pausado',
                label: 'Aguardando o cliente (prazo pausado)',
            },
        );
    });

    it('vencida fora de aguardando o cliente é Atrasado', () => {
        expect(deadlineBadge({ status: 'a_fazer', dueOn: '2026-11-13' }, today)).toEqual({
            id: 'atrasado',
            label: 'Atrasado',
        });
    });

    it('vencida e bloqueada é Atrasado', () => {
        expect(deadlineBadge({ status: 'bloqueado', dueOn: '2026-11-13' }, today).id).toBe(
            'atrasado',
        );
    });

    it('devolve um selo que não pode ser alterado', () => {
        const badge = deadlineBadge({ status: 'feito', dueOn: null }, today);
        expect(Object.isFrozen(badge)).toBe(true);
    });

    it('vencendo hoje é Vence hoje', () => {
        expect(deadlineBadge({ status: 'em_andamento', dueOn: today }, today)).toEqual({
            id: 'hoje',
            label: 'Vence hoje',
        });
    });

    it('prazo futuro é No prazo, inclusive aguardando o cliente', () => {
        expect(deadlineBadge({ status: 'a_fazer', dueOn: '2026-11-17' }, today)).toEqual({
            id: 'no_prazo',
            label: 'No prazo',
        });
        expect(deadlineBadge({ status: 'aguardando_cliente', dueOn: '2026-11-20' }, today).id).toBe(
            'no_prazo',
        );
    });
});
