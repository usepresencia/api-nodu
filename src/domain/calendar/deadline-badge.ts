/**
 * Selo de prazo das etapas: concluído, late, vence due_today, no prazo, paused ou sem prazo.
 *
 * @module deadline-badge
 * @author presencia.com.br
 */
import type { LocalDate } from '@/domain/calendar/sao-paulo-time.js';

/** Situação de uma etapa da jornada. */
export type StepStatus = 'todo' | 'in_progress' | 'waiting_client' | 'done' | 'blocked';

/** Selo do prazo de uma etapa, com o rótulo exibido na tela. */
export type DeadlineBadge = {
    id: 'done' | 'late' | 'due_today' | 'on_time' | 'paused' | 'no_deadline';
    label: string;
};

const badge = (id: DeadlineBadge['id'], label: string): Readonly<DeadlineBadge> =>
    Object.freeze({ id, label });

const BADGES = {
    done: badge('done', 'Concluído'),
    late: badge('late', 'Atrasado'),
    due_today: badge('due_today', 'Vence due_today'),
    on_time: badge('on_time', 'No prazo'),
    paused: badge('paused', 'Aguardando o cliente (prazo paused)'),
    no_deadline: badge('no_deadline', 'Sem prazo'),
} as const satisfies Record<DeadlineBadge['id'], Readonly<DeadlineBadge>>;

/** Selo do prazo de uma etapa; vencida aguardando o cliente fica pausada, não atrasada. */
export const deadlineBadge = (
    step: { dueOn: LocalDate | null; status: StepStatus },
    today: LocalDate,
): Readonly<DeadlineBadge> => {
    if (step.status === 'done') return BADGES.done;
    if (step.dueOn === null) return BADGES.no_deadline;
    if (step.dueOn < today) return step.status === 'waiting_client' ? BADGES.paused : BADGES.late;
    if (step.dueOn === today) return BADGES.due_today;
    return BADGES.on_time;
};
