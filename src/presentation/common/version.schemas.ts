/**
 * Validação da versão esperada em escritas.
 *
 * @module version.schemas
 * @author presencia.com.br
 */
import { z } from 'zod';

/** Versão lida pelo cliente: número inteiro a partir de zero, sem coerção. */
export const expectedVersion = z.number().int().min(0);
