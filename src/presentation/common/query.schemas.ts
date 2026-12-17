/**
 * Validação de flags de consulta.
 *
 * @module query.schemas
 * @author presencia.com.br
 */
import { z } from 'zod';

/** Flag de arquivamento: aceita as strings true e false, com padrão false. */
export const archivedFlag = z
    .enum(['true', 'false'])
    .default('false')
    .transform(value => value === 'true');
