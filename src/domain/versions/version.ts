/**
 * Versão gravada de um assunto versionado (chave de configuração, produto ou regra de prazo).
 *
 * @module version
 * @author presencia.com.br
 */

/** Versão de um assunto; `value` nulo volta ao padrão e `restoredFrom` diz qual versão foi restaurada. */
export type VersionRecord = {
    version: number;
    value: unknown;
    restoredFrom: number | null;
    createdBy: string;
    createdAt: Date;
};
