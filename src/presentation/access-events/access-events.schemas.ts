/**
 * Schema do corpo do webhook de eventos de acesso.
 *
 * @module access-events.schemas
 * @author presencia.com.br
 */
import { NODU_PRODUCT_ID } from '@/domain/access/access-event.js';
import { parseWorkspaceId } from '@/domain/workspace/workspace-id.js';
import { z } from 'zod';

const text = (max: number) => z.string().min(1).max(max);
const optional = (max: number) =>
    z
        .string()
        .max(max)
        .nullish()
        .transform(value => value || null);

/** Corpo enviado pelo login central; campos que a NODU não usa são descartados. */
export const accessEventSchema = z
    .object({
        id: z.uuid(),
        // Tipo novo do auth não é erro: a NODU o ignora com 204, senão o auth tentaria de novo por horas.
        type: text(64),
        occurredAt: z.iso.datetime({ offset: true }).transform(value => new Date(value)),
        productId: text(64),
        // Empresa do evento; só os eventos da NODU precisam de UUID v4 (conferido abaixo).
        workspaceId: z.string().max(128),
        identityId: optional(128),
        firebaseUid: optional(128),
        email: optional(320),
        name: optional(200),
        role: optional(64),
        status: optional(32),
    })
    // Evento de outro produto responde 204 mesmo com empresa que a NODU não reconhece; o da NODU com
    // empresa inválida é 400, e a gravação é em minúsculas.
    .transform((event, ctx) => {
        const workspaceId = parseWorkspaceId(event.workspaceId);
        if (!workspaceId && event.productId === NODU_PRODUCT_ID) {
            ctx.addIssue({
                code: 'custom',
                path: ['workspaceId'],
                message: 'Empresa deve ser um UUID v4.',
            });
            return z.NEVER;
        }
        return { ...event, workspaceId: workspaceId ?? event.workspaceId };
    });
