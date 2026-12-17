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

const BADGES = {
    concluido: { id: 'concluido', label: 'Concluído' },
    atrasado: { id: 'atrasado', label: 'Atrasado' },
    hoje: { id: 'hoje', label: 'Vence hoje' },
    no_prazo: { id: 'no_prazo', label: 'No prazo' },
    pausado: { id: 'pausado', label: 'Aguardando o cliente (prazo pausado)' },
    sem_prazo: { id: 'sem_prazo', label: 'Sem prazo' },
} as const satisfies Record<DeadlineBadge['id'], DeadlineBadge>;

/**
 * Calcula o selo do prazo de uma etapa; o atraso do cliente pausa o prazo em vez de contar como atraso da equipe.
 */
export const deadlineBadge = (
    step: { dueOn: LocalDate | null; status: StepStatus },
    today: LocalDate,
): DeadlineBadge => {
    if (step.status === 'feito') return BADGES.concluido;
    if (step.dueOn === null) return BADGES.sem_prazo;
    if (step.dueOn < today)
        return step.status === 'aguardando_cliente' ? BADGES.pausado : BADGES.atrasado;
    if (step.dueOn === today) return BADGES.hoje;
    return BADGES.no_prazo;
};
