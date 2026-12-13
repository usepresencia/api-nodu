/**
 * Marcação de rotas que não exigem login.
 *
 * @module public.decorator
 * @author presencia.com.br
 */
import { type CustomDecorator, SetMetadata } from '@nestjs/common';

/** Chave de metadado que marca a rota como pública. */
export const IS_PUBLIC_KEY = 'isPublic';

/** Marca a rota (ou o controller) como pública para o guard de autenticação. */
export const Public = (): CustomDecorator<string> => SetMetadata(IS_PUBLIC_KEY, true);
