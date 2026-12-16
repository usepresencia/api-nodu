/**
 * Schema do corpo do webhook de eventos de acesso.
 *
 * @module access-events.schemas
 * @author presencia.com.br
 */
import { z } from 'zod';

const text = (max: number) => z.string().min(1).max(max);
const optional = (max: number) =>
    z
        .string()
        .max(max)
        .nullish()
        .transform(value => value || null);

/** Corpo enviado pelo login central; campos que a NODU não usa são descartados. */
export const accessEventSchema = z.object({
    id: z.uuid(),
    // Tipo novo do auth não é erro: a NODU o ignora com 204, senão o auth tentaria de novo por horas.
    type: text(64),
    occurredAt: z.iso.datetime({ offset: true }).transform(value => new Date(value)),
    productId: text(64),
    // Empresa do evento: UUID v4 (qualquer empresa NODU); outro valor é 400, e a gravação é em minúsculas.
    workspaceId: z.uuid({ version: 'v4' }).transform(value => value.toLowerCase()),
    identityId: optional(128),
    firebaseUid: optional(128),
    email: optional(320),
    name: optional(200),
    role: optional(64),
    status: optional(32),
});
