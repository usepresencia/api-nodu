/**
 * Erros de domínio dos assuntos versionados.
 *
 * @module version.errors
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';

/** A versão lida não é mais a atual: outra gravação veio antes. */
export const versionConflict = () =>
    new DomainError(
        ErrorCode.CONFLICT,
        'Alguém alterou isto enquanto você editava. Recarregue para ver a versão atual.',
    );

/** O assunto não tem a versão pedida. */
export const versionNotFound = () => new DomainError(ErrorCode.NOT_FOUND, 'Versão não encontrada.');

/** O assunto não existe na empresa (ou não é versionado). */
export const subjectNotFound = () => new DomainError(ErrorCode.NOT_FOUND, 'Item não encontrado.');

/** A pessoa não tem papel para gravar o assunto. */
export const subjectWriteForbidden = () =>
    new DomainError(ErrorCode.FORBIDDEN, 'Você não tem acesso a esta funcionalidade.');
