/**
 * Tipos da checagem de migração destrutiva (RNF-015).
 *
 * @module check-migrations.d
 * @author presencia.com.br
 */
export const ACCEPTED_MIGRATIONS: string[];
export function findDestructive(sql: string): string[];
export function checkMigrationsDir(dir: string, accepted: string[]): string[];
