/**
 * Tipo da requisição depois da autenticação.
 *
 * @module auth-request.types
 * @author presencia.com.br
 */
import type { Profile } from '@/domain/profiles/profile.entity.js';
import type { Request } from 'express';

/** Requisição Express com o perfil autenticado gravado pelo guard. */
export type AuthenticatedRequest = Request & { profile?: Profile };
