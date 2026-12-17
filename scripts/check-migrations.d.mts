export const ACCEPTED_MIGRATIONS: string[];
export function findDestructive(sql: string): string[];
export function checkMigrationsDir(dir: string, accepted: string[]): string[];
