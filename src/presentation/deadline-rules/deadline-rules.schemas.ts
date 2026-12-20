/**
 * Schemas de entrada das rotas de regras de prazo.
 *
 * @module deadline-rules.schemas
 * @author presencia.com.br
 */
import {
    deadlineRuleFieldsSchema,
    deadlineRuleValueSchema,
} from '@/domain/deadline-rules/deadline-rule-value.js';
import { archivedFlag } from '@/presentation/common/query.schemas.js';
import { expectedVersion } from '@/presentation/common/version.schemas.js';
import { z } from 'zod';

/** Query de `GET /deadline-rules`: `archived` vale `false` se ausente. */
export const listDeadlineRulesQuerySchema = z
    .object({
        archived: archivedFlag,
    })
    .strict();

/** Query validada de `GET /deadline-rules`. */
export type ListDeadlineRulesQuery = z.infer<typeof listDeadlineRulesQuerySchema>;

/** Corpo de `POST /deadline-rules`: o evento (conferido no catálogo pelo caso de uso) e os campos. */
export const createDeadlineRuleSchema = deadlineRuleFieldsSchema
    .extend({ event: z.string('Escolha o evento.') })
    .strict();

/** Corpo validado de `POST /deadline-rules`. */
export type CreateDeadlineRuleInput = z.infer<typeof createDeadlineRuleSchema>;

/** Corpo de `PATCH /deadline-rules/:id`: o valor completo e a versão lida pela tela; o evento não muda. */
export const updateDeadlineRuleSchema = deadlineRuleValueSchema.extend({
    version: expectedVersion,
});

/** Corpo validado de `PATCH /deadline-rules/:id`. */
export type UpdateDeadlineRuleInput = z.infer<typeof updateDeadlineRuleSchema>;

/** Parâmetro `:id` das rotas de regra. */
export const deadlineRuleIdSchema = z.uuid();
