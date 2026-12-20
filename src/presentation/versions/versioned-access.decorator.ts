/**
 * Assunto explícito das rotas de escrita e histórico versionado.
 *
 * @module versioned-access.decorator
 * @author presencia.com.br
 */
import { SetMetadata } from '@nestjs/common';
/** Chave de metadados da rota. */
export const VERSIONED_SUBJECT = Symbol('VersionedSubject');
/** Resolução estável do assunto pelos parâmetros da rota. */
export type SubjectRoute =
    | { kind: 'config' | 'product' | 'deadline_rule'; parameter: string }
    | { raw: true }
    | { fixed: string };
/** Declara o assunto versionado da rota. */
export const VersionedSubject = (route: SubjectRoute) => SetMetadata(VERSIONED_SUBJECT, route);
