/**
 * Selo de prazo das etapas: concluído, atrasado, vence hoje, no prazo, pausado ou sem prazo.
 *
 * @module deadline-badge
 * @author presencia.com.br
 */
import type { LocalDate } from '@/domain/calendar/sao-paulo-time.js';

/** Situação de uma etapa da jornada. */
export type StepStatus = 'a_fazer' | 'em_andamento' | 'aguardando_cliente' | 'feito' | 'bloqueado';

/** Selo do prazo de uma etapa, com o rótulo exibido na tela. */
export type DeadlineBadge = {
    id: 'concluido' | 'atrasado' | 'hoje' | 'no_prazo' | 'pausado' | 'sem_prazo';
    label: string;
};

const badge = (id: DeadlineBadge['id'], label: string): Readonly<DeadlineBadge> =>
    Object.freeze({ id, label });

const BADGES = {
    concluido: badge('concluido', 'Concluído'),
    atrasado: badge('atrasado', 'Atrasado'),
    hoje: badge('hoje', 'Vence hoje'),
    no_prazo: badge('no_prazo', 'No prazo'),
    pausado: badge('pausado', 'Aguardando o cliente (prazo pausado)'),
    sem_prazo: badge('sem_prazo', 'Sem prazo'),
} as const satisfies Record<DeadlineBadge['id'], Readonly<DeadlineBadge>>;

/** Selo do prazo de uma etapa; vencida aguardando o cliente fica pausada, não atrasada. */
export const deadlineBadge = (
    step: { dueOn: LocalDate | null; status: StepStatus },
    today: LocalDate,
): Readonly<DeadlineBadge> => {
    if (step.status === 'feito') return BADGES.concluido;
    if (step.dueOn === null) return BADGES.sem_prazo;
    if (step.dueOn < today)
        return step.status === 'aguardando_cliente' ? BADGES.pausado : BADGES.atrasado;
    if (step.dueOn === today) return BADGES.hoje;
    return BADGES.no_prazo;
};
